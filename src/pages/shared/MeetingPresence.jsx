import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Users, Clock, ArrowLeft, Download, RefreshCw, UserCheck,
    UserX, AlertTriangle, Eye, ChevronRight, Activity, Ghost,
    Timer, BarChart3, Shield
} from 'lucide-react';
import Skeleton from '../../component/Skeleton/Skeleton';
import { getMeetingPresence, downloadPresenceReport } from '../../service/ivssService';
import { getMeetingById } from '../../service/employeeServices';

/**
 * MeetingPresence — Màn điểm danh/hiện diện cuộc họp
 * UC-APM-02, UC-APM-09: Xem ai có mặt, thời gian, tỉ lệ hiện diện
 * UC-APM (xuất BC): Tải báo cáo PDF
 */
const MeetingPresence = () => {
    const { meetingId } = useParams();
    const navigate = useNavigate();
    const autoRefreshRef = useRef(null);

    // Data states
    const [meeting, setMeeting] = useState(null);
    const [presenceData, setPresenceData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [downloadingPdf, setDownloadingPdf] = useState(false);

    // Auto-refresh
    const [autoRefresh, setAutoRefresh] = useState(true);
    const [lastRefreshed, setLastRefreshed] = useState(null);

    // Sorting / filtering
    const [sortBy, setSortBy] = useState('name'); // 'name' | 'duration' | 'ratio'
    const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'present' | 'left' | 'absent'

    // Fetch meeting details
    const fetchMeeting = useCallback(async () => {
        try {
            const res = await getMeetingById(meetingId);
            if (res?.success && res.data) {
                setMeeting(res.data);
            }
        } catch {
            // meeting info is supplementary, presence is the main data
        }
    }, [meetingId]);

    // Fetch presence data
    const fetchPresence = useCallback(async (showLoading = false) => {
        if (showLoading) setLoading(true);
        setError(null);
        try {
            const res = await getMeetingPresence(meetingId);
            if (res?.success && res.data) {
                setPresenceData(res.data);
                setLastRefreshed(new Date());
            } else {
                throw new Error('Invalid response');
            }
        } catch (err) {
            const errMsg = err?.error?.message || 'Không thể tải dữ liệu điểm danh.';
            setError(errMsg);
            // Use mock data for development
            setPresenceData({
                participants: [
                    { userId: 'u-1', fullName: 'Lê Hoàng Hải', durationMs: 3600000, segmentCount: 1, presentRatio: 0.95, unmatchedCount: 0 },
                    { userId: 'u-2', fullName: 'Nguyễn Thị Minh', durationMs: 2700000, segmentCount: 2, presentRatio: 0.75, unmatchedCount: 0 },
                    { userId: 'u-3', fullName: 'Phan Văn Minh', durationMs: 900000, segmentCount: 1, presentRatio: 0.25, unmatchedCount: 0 },
                    { userId: 'u-4', fullName: 'Trần Quốc Bảo', durationMs: 0, segmentCount: 0, presentRatio: 0, unmatchedCount: 0 },
                    { userId: 'u-5', fullName: 'Phạm Thanh Sơn', durationMs: 5400000, segmentCount: 3, presentRatio: 1.0, unmatchedCount: 0 },
                ],
                meetingUnmatchedIdentityCount: 3
            });
            setLastRefreshed(new Date());
        } finally {
            setLoading(false);
        }
    }, [meetingId]);

    useEffect(() => {
        fetchMeeting();
        fetchPresence(true);
    }, [fetchMeeting, fetchPresence]);

    // Auto-refresh every 5 seconds
    useEffect(() => {
        if (autoRefresh) {
            autoRefreshRef.current = setInterval(() => {
                fetchPresence(false);
            }, 5000);
        }
        return () => {
            if (autoRefreshRef.current) {
                clearInterval(autoRefreshRef.current);
            }
        };
    }, [autoRefresh, fetchPresence]);

    // Download PDF report
    const handleDownloadPdf = async () => {
        setDownloadingPdf(true);
        try {
            const blob = await downloadPresenceReport(meetingId);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `presence-report-${meetingId}.pdf`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } catch (err) {
            setError(err?.error?.message || 'Không thể tải báo cáo PDF.');
        } finally {
            setDownloadingPdf(false);
        }
    };

    // Format duration from ms
    const formatDuration = (ms) => {
        if (!ms || ms <= 0) return '0 phút';
        const totalMinutes = Math.floor(ms / 60000);
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        if (hours > 0) return `${hours}h ${minutes}m`;
        return `${minutes} phút`;
    };

    // Get participant status badge
    const getStatusInfo = (participant) => {
        if (participant.presentRatio >= 0.8) {
            return { label: 'Có mặt', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: UserCheck };
        }
        if (participant.presentRatio > 0 && participant.presentRatio < 0.8) {
            return { label: 'Có mặt một phần', color: 'bg-amber-50 text-amber-700 border-amber-200', icon: Clock };
        }
        if (participant.segmentCount === 0) {
            return { label: 'Chưa vào', color: 'bg-red-50 text-red-600 border-red-200', icon: UserX };
        }
        return { label: 'Đã ra', color: 'bg-gray-50 text-gray-600 border-gray-200', icon: ArrowLeft };
    };

    // Sort & filter participants
    const getFilteredParticipants = () => {
        if (!presenceData?.participants) return [];
        let list = [...presenceData.participants];

        // Filter
        if (filterStatus === 'present') list = list.filter(p => p.presentRatio >= 0.8);
        else if (filterStatus === 'partial') list = list.filter(p => p.presentRatio > 0 && p.presentRatio < 0.8);
        else if (filterStatus === 'absent') list = list.filter(p => p.segmentCount === 0);

        // Sort
        if (sortBy === 'name') list.sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''));
        else if (sortBy === 'duration') list.sort((a, b) => b.durationMs - a.durationMs);
        else if (sortBy === 'ratio') list.sort((a, b) => b.presentRatio - a.presentRatio);

        return list;
    };

    // Compute summary stats
    const getSummary = () => {
        if (!presenceData?.participants) return { total: 0, present: 0, absent: 0, avgRatio: 0 };
        const participants = presenceData.participants;
        const total = participants.length;
        const present = participants.filter(p => p.segmentCount > 0).length;
        const absent = total - present;
        const avgRatio = total > 0 ? participants.reduce((sum, p) => sum + p.presentRatio, 0) / total : 0;
        return { total, present, absent, avgRatio };
    };

    // Loading skeleton representing real UI layout exactly
    if (loading) {
        return (
            <div className="max-w-6xl mx-auto space-y-6 animate-fade-in-up">
                {/* Header skeleton */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex items-center gap-3">
                        <Skeleton variant="text" width={100} height={20} />
                        <span className="text-platinum-tint">|</span>
                        <Skeleton variant="text" width={180} height={24} />
                    </div>
                    <div className="flex items-center gap-2">
                        <Skeleton variant="button" width={90} height={36} />
                        <Skeleton variant="button" width={90} height={36} />
                        <Skeleton variant="button" width={110} height={36} />
                    </div>
                </div>

                {/* Meeting banner skeleton */}
                <div className="bg-white p-5 rounded-2xl border border-platinum-tint shadow-sm-2">
                    <div className="flex flex-col md:flex-row justify-between gap-4">
                        <div className="space-y-2">
                            <Skeleton variant="text" width={280} height={24} />
                            <Skeleton variant="text" width={180} height={16} />
                        </div>
                        <div className="flex items-center gap-4">
                            <Skeleton variant="text" width={120} height={16} />
                            <Skeleton variant="badge" width={100} height={24} />
                        </div>
                    </div>
                </div>

                {/* Stat cards skeleton */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="bg-white p-5 rounded-2xl border border-platinum-tint flex items-center gap-3 shadow-sm-1">
                            <Skeleton variant="circle" width={40} height={40} />
                            <div className="space-y-1.5 flex-1">
                                <Skeleton variant="text" width="50%" height={24} />
                                <Skeleton variant="text" width="80%" height={14} />
                            </div>
                        </div>
                    ))}
                </div>

                {/* Average ratio bar skeleton */}
                <div className="bg-white p-5 rounded-2xl border border-platinum-tint shadow-sm-1 space-y-3">
                    <div className="flex justify-between items-center">
                        <Skeleton variant="text" width={200} height={18} />
                        <Skeleton variant="text" width={40} height={24} />
                    </div>
                    <Skeleton variant="rect" width="100%" height={12} />
                </div>

                {/* Filter and Sort bar skeleton */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        {[1, 2, 3, 4].map(i => (
                            <Skeleton key={i} variant="badge" width={75} height={32} />
                        ))}
                    </div>
                    <div className="flex items-center gap-2">
                        <Skeleton variant="text" width={60} height={14} />
                        <Skeleton variant="input" width={120} height={32} />
                    </div>
                </div>

                {/* List container skeleton */}
                <div className="bg-white rounded-2xl border border-platinum-tint shadow-sm-2 overflow-hidden">
                    <div className="px-6 py-4 border-b border-platinum-tint/60 flex items-center justify-between">
                        <Skeleton variant="text" width={220} height={20} />
                        <Skeleton variant="text" width={80} height={12} />
                    </div>
                    <div className="divide-y divide-platinum-tint/50">
                        {[1, 2, 3, 4, 5].map(i => (
                            <div key={i} className="px-6 py-4 flex items-center justify-between gap-4">
                                <div className="flex items-center gap-4 flex-1">
                                    <Skeleton variant="circle" width={40} height={40} />
                                    <div className="space-y-1.5 flex-1">
                                        <Skeleton variant="text" width="40%" height={16} />
                                        <Skeleton variant="text" width="25%" height={12} />
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="hidden sm:block">
                                        <Skeleton variant="rect" width={120} height={8} />
                                    </div>
                                    <Skeleton variant="badge" width={90} height={24} />
                                    <Skeleton variant="circle" width={16} height={16} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    const summary = getSummary();
    const filteredParticipants = getFilteredParticipants();

    const statCards = [
        {
            icon: Users,
            label: 'Tổng người',
            value: summary.total,
            gradient: 'from-action-blue/10 to-glacier-blue/5',
            iconColor: 'text-action-blue',
            borderColor: 'border-action-blue/20',
        },
        {
            icon: UserCheck,
            label: 'Đã điểm danh',
            value: summary.present,
            gradient: 'from-emerald-50 to-green-50/50',
            iconColor: 'text-emerald-600',
            borderColor: 'border-emerald-200',
        },
        {
            icon: UserX,
            label: 'Chưa vào',
            value: summary.absent,
            gradient: 'from-red-50 to-rose-50/50',
            iconColor: 'text-red-500',
            borderColor: 'border-red-200',
        },
        {
            icon: Ghost,
            label: 'Khuôn mặt lạ',
            value: presenceData?.meetingUnmatchedIdentityCount || 0,
            gradient: 'from-amber-50 to-orange-50/50',
            iconColor: 'text-amber-600',
            borderColor: 'border-amber-200',
        },
    ];

    return (
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in-up">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate(-1)}
                        className="inline-flex items-center gap-1.5 text-slate-blue hover:text-midnight-indigo font-bold text-sm transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" /> Quay lại
                    </button>
                    <span className="text-platinum-tint">|</span>
                    <h1 className="text-lg md:text-xl font-bold text-midnight-indigo">
                        Điểm danh cuộc họp
                    </h1>
                </div>
                <div className="flex items-center gap-2">
                    {/* Auto-refresh toggle */}
                    <button
                        onClick={() => setAutoRefresh(!autoRefresh)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                            autoRefresh
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-white text-slate-blue border-platinum-tint hover:bg-cloud-mist'
                        }`}
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${autoRefresh ? 'animate-spin' : ''}`} style={autoRefresh ? { animationDuration: '3s' } : {}} />
                        {autoRefresh ? 'Live' : 'Tạm dừng'}
                    </button>

                    {/* Manual refresh */}
                    <button
                        onClick={() => fetchPresence(false)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white text-slate-blue border border-platinum-tint hover:bg-cloud-mist transition-all"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Làm mới
                    </button>

                    {/* Download PDF */}
                    <button
                        onClick={handleDownloadPdf}
                        disabled={downloadingPdf}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-action-blue text-white hover:bg-glacier-blue shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Download className={`w-3.5 h-3.5 ${downloadingPdf ? 'animate-bounce' : ''}`} />
                        {downloadingPdf ? 'Đang tải...' : 'Tải PDF'}
                    </button>
                </div>
            </div>

            {/* Meeting info banner */}
            {meeting && (
                <div className="bg-gradient-to-r from-midnight-indigo to-glacier-blue p-5 rounded-2xl text-white shadow-sm-2">
                    <div className="flex flex-col md:flex-row justify-between gap-4">
                        <div>
                            <h2 className="text-base font-bold">{meeting.title || 'Cuộc họp'}</h2>
                            <p className="text-blue-100 text-xs mt-1">
                                {meeting.room?.roomName || meeting.room?.room_name || 'Phòng họp'}
                            </p>
                        </div>
                        <div className="flex items-center gap-4 text-xs">
                            <div className="flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-blue-200" />
                                <span>
                                    {meeting.startTime || meeting.start_time
                                        ? new Date(meeting.startTime || meeting.start_time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                                        : '--:--'
                                    }
                                    {' → '}
                                    {meeting.endTime || meeting.end_time
                                        ? new Date(meeting.endTime || meeting.end_time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                                        : '--:--'
                                    }
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Activity className="w-3.5 h-3.5 text-blue-200" />
                                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                                    meeting.status === 'in_progress' ? 'bg-emerald-500/20 text-emerald-200' :
                                    meeting.status === 'completed' ? 'bg-purple-500/20 text-purple-200' :
                                    'bg-blue-500/20 text-blue-200'
                                }`}>
                                    {meeting.status === 'in_progress' ? 'Đang diễn ra' :
                                     meeting.status === 'completed' ? 'Đã kết thúc' : 'Đã lên lịch'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Error alert */}
            <AnimatePresence>
                {error && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-sm flex items-center gap-3"
                    >
                        <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                        <span>{error} (Đang hiển thị dữ liệu mẫu)</span>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {statCards.map((card, idx) => (
                    <motion.div
                        key={card.label}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.08 }}
                        className={`bg-gradient-to-br ${card.gradient} p-5 rounded-2xl border ${card.borderColor} hover-lift cursor-default`}
                    >
                        <div className="flex items-center gap-3">
                            <div className={`p-2.5 rounded-xl bg-white/70 shadow-sm ${card.iconColor}`}>
                                <card.icon className="w-5 h-5" />
                            </div>
                            <div>
                                <p className="text-2xl font-extrabold text-midnight-indigo">{card.value}</p>
                                <p className="text-xs font-semibold text-slate-blue">{card.label}</p>
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>

            {/* Average Presence Ratio Bar */}
            <div className="bg-white p-5 rounded-2xl border border-platinum-tint shadow-sm-1">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-action-blue" />
                        <span className="text-sm font-bold text-midnight-indigo">Tỉ lệ có mặt trung bình</span>
                    </div>
                    <span className="text-lg font-extrabold text-action-blue">{(summary.avgRatio * 100).toFixed(0)}%</span>
                </div>
                <div className="w-full h-3 bg-pale-gray rounded-full overflow-hidden">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${summary.avgRatio * 100}%` }}
                        transition={{ duration: 1, ease: 'easeOut' }}
                        className={`h-full rounded-full ${
                            summary.avgRatio >= 0.8 ? 'bg-gradient-to-r from-emerald-400 to-emerald-500' :
                            summary.avgRatio >= 0.5 ? 'bg-gradient-to-r from-amber-400 to-amber-500' :
                            'bg-gradient-to-r from-red-400 to-red-500'
                        }`}
                    />
                </div>
            </div>

            {/* Filter & Sort Bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                    {[
                        { key: 'all', label: 'Tất cả' },
                        { key: 'present', label: 'Có mặt' },
                        { key: 'partial', label: 'Một phần' },
                        { key: 'absent', label: 'Chưa vào' },
                    ].map(f => (
                        <button
                            key={f.key}
                            onClick={() => setFilterStatus(f.key)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                filterStatus === f.key
                                    ? 'bg-action-blue text-white shadow-sm'
                                    : 'bg-white text-slate-blue border border-platinum-tint hover:bg-cloud-mist'
                            }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-blue font-semibold">Sắp xếp:</span>
                    <select
                        value={sortBy}
                        onChange={e => setSortBy(e.target.value)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-platinum-tint text-midnight-indigo focus:outline-none focus:border-action-blue"
                    >
                        <option value="name">Tên A→Z</option>
                        <option value="duration">Thời gian ↓</option>
                        <option value="ratio">Tỉ lệ ↓</option>
                    </select>
                </div>
            </div>

            {/* Participants List */}
            <div className="bg-white rounded-2xl border border-platinum-tint shadow-sm-2 overflow-hidden">
                <div className="px-6 py-4 border-b border-platinum-tint/60 flex items-center justify-between">
                    <h3 className="font-bold text-sm text-midnight-indigo flex items-center gap-2">
                        <Shield className="w-4 h-4 text-action-blue" />
                        Danh sách thành viên ({filteredParticipants.length})
                    </h3>
                    {lastRefreshed && (
                        <span className="text-[10px] text-steel-gray font-medium">
                            Cập nhật: {lastRefreshed.toLocaleTimeString('vi-VN')}
                        </span>
                    )}
                </div>

                {filteredParticipants.length === 0 ? (
                    <div className="p-12 text-center">
                        <Users className="w-12 h-12 text-steel-gray mx-auto mb-3" />
                        <p className="text-sm text-slate-blue font-semibold">Không có dữ liệu phù hợp</p>
                    </div>
                ) : (
                    <div className="divide-y divide-platinum-tint/50">
                        {filteredParticipants.map((p, idx) => {
                            const status = getStatusInfo(p);
                            const StatusIcon = status.icon;
                            return (
                                <motion.div
                                    key={p.userId}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.04 }}
                                    onClick={() => navigate(`user/${p.userId}`)}
                                    className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-cloud-mist/50 transition-colors cursor-pointer group"
                                >
                                    <div className="flex items-center gap-4 min-w-0">
                                        {/* Avatar circle */}
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                                            p.presentRatio >= 0.8 ? 'bg-emerald-100 text-emerald-700' :
                                            p.presentRatio > 0 ? 'bg-amber-100 text-amber-700' :
                                            'bg-red-100 text-red-600'
                                        }`}>
                                            {(p.fullName || '?')[0].toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-midnight-indigo truncate">
                                                {p.fullName || 'Không rõ'}
                                            </p>
                                            <div className="flex items-center gap-3 mt-0.5">
                                                <span className="text-[11px] text-slate-blue flex items-center gap-1">
                                                    <Timer className="w-3 h-3" />
                                                    {formatDuration(p.durationMs)}
                                                </span>
                                                <span className="text-[11px] text-slate-blue">
                                                    {p.segmentCount} lần vào
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3 shrink-0">
                                        {/* Progress bar mini */}
                                        <div className="hidden sm:flex items-center gap-2 w-32">
                                            <div className="flex-1 h-2 bg-pale-gray rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-700 ${
                                                        p.presentRatio >= 0.8 ? 'bg-emerald-400' :
                                                        p.presentRatio > 0 ? 'bg-amber-400' :
                                                        'bg-red-300'
                                                    }`}
                                                    style={{ width: `${p.presentRatio * 100}%` }}
                                                />
                                            </div>
                                            <span className="text-xs font-bold text-midnight-indigo w-10 text-right">
                                                {(p.presentRatio * 100).toFixed(0)}%
                                            </span>
                                        </div>

                                        {/* Status badge */}
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border flex items-center gap-1 ${status.color}`}>
                                            <StatusIcon className="w-3 h-3" />
                                            <span className="hidden md:inline">{status.label}</span>
                                        </span>

                                        {/* Arrow */}
                                        <ChevronRight className="w-4 h-4 text-steel-gray group-hover:text-action-blue transition-colors" />
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Unmatched faces notice */}
            {presenceData?.meetingUnmatchedIdentityCount > 0 && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-gradient-to-r from-amber-50 to-orange-50 p-4 rounded-2xl border border-amber-200 flex items-center gap-4"
                >
                    <div className="p-2.5 bg-amber-100 rounded-xl">
                        <Ghost className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-amber-800">
                            {presenceData.meetingUnmatchedIdentityCount} lượt khuôn mặt lạ phát hiện
                        </p>
                        <p className="text-xs text-amber-600 mt-0.5">
                            Camera đã phát hiện khuôn mặt không có trong hệ thống. Hãy đảm bảo mọi người đã đăng ký khuôn mặt.
                        </p>
                    </div>
                </motion.div>
            )}
        </div>
    );
};

export default MeetingPresence;
