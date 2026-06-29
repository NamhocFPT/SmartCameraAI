import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    ArrowLeft, Clock, Timer, User, LogIn, LogOut,
    Activity, AlertTriangle, CheckCircle, XCircle, TrendingUp
} from 'lucide-react';
import { getUserPresenceTimeline } from '../../service/ivssService';
import Skeleton from '../../component/Skeleton/Skeleton';

/**
 * UserPresenceTimeline — Lịch sử vào/ra từng người trong cuộc họp
 * UC-APM-07, UC-APM-08: Chi tiết timeline các lượt vào/ra, tổng thời gian hiện diện
 */
const UserPresenceTimeline = () => {
    const { meetingId, userId } = useParams();
    const navigate = useNavigate();

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchTimeline = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await getUserPresenceTimeline(meetingId, userId);
            if (res?.success && res.data) {
                setData(res.data);
            } else {
                throw new Error('Invalid response');
            }
        } catch (err) {
            setError(err?.error?.message || 'Không thể tải dữ liệu timeline.');
            // Mock data for development
            setData({
                fullName: 'Nguyễn Thị Minh',
                duration: { durationMs: 2700000, presentRatio: 0.75 },
                timeline: {
                    segments: [
                        { start: new Date(Date.now() - 7200000).toISOString(), end: new Date(Date.now() - 5400000).toISOString(), state: 'present', source: 'face_recognition' },
                        { start: new Date(Date.now() - 3600000).toISOString(), end: new Date(Date.now() - 2700000).toISOString(), state: 'present', source: 'face_recognition' },
                        { start: new Date(Date.now() - 1800000).toISOString(), end: null, state: 'present', source: 'face_recognition' },
                    ],
                    events: [
                        { at: new Date(Date.now() - 7200000).toISOString(), direction: 'enter' },
                        { at: new Date(Date.now() - 5400000).toISOString(), direction: 'leave' },
                        { at: new Date(Date.now() - 3600000).toISOString(), direction: 'enter' },
                        { at: new Date(Date.now() - 2700000).toISOString(), direction: 'leave' },
                        { at: new Date(Date.now() - 1800000).toISOString(), direction: 'enter' },
                    ]
                }
            });
        } finally {
            setLoading(false);
        }
    }, [meetingId, userId]);

    useEffect(() => {
        fetchTimeline();
    }, [fetchTimeline]);

    // Format duration from ms
    const formatDuration = (ms) => {
        if (!ms || ms <= 0) return '0 phút';
        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const secs = totalSeconds % 60;
        if (hours > 0) return `${hours}h ${minutes}m ${secs}s`;
        if (minutes > 0) return `${minutes} phút ${secs}s`;
        return `${secs}s`;
    };

    // Format time
    const formatTime = (isoStr) => {
        if (!isoStr) return '--:--';
        return new Date(isoStr).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    };

    // Determine if person is currently in room
    const isCurrentlyInRoom = () => {
        if (!data?.timeline?.events?.length) return false;
        const lastEvent = data.timeline.events[data.timeline.events.length - 1];
        return lastEvent.direction === 'enter';
    };

    // Get check-in time (first enter)
    const getCheckIn = () => {
        if (!data?.timeline?.events?.length) return null;
        const firstEnter = data.timeline.events.find(e => e.direction === 'enter');
        return firstEnter ? firstEnter.at : null;
    };

    // Get check-out time (last leave)
    const getCheckOut = () => {
        if (!data?.timeline?.events?.length) return null;
        const leaves = data.timeline.events.filter(e => e.direction === 'leave');
        return leaves.length > 0 ? leaves[leaves.length - 1].at : null;
    };

    // Loading
    if (loading) {
        return (
            <div className="max-w-4xl mx-auto space-y-6 animate-fade-in-up">
                {/* Header skeleton */}
                <div className="flex items-center gap-3">
                    <Skeleton variant="text" width={100} height={20} />
                    <span className="text-platinum-tint">|</span>
                    <Skeleton variant="text" width={150} height={24} />
                </div>

                {/* Person Info Card skeleton */}
                <div className="bg-white rounded-2xl border border-platinum-tint shadow-sm-2 overflow-hidden">
                    <div className="h-1.5 bg-pale-gray" />
                    <div className="p-6">
                        <div className="flex flex-col md:flex-row justify-between gap-6">
                            <div className="flex items-start gap-4 flex-1">
                                <Skeleton variant="circle" width={56} height={56} />
                                <div className="space-y-2 flex-1">
                                    <Skeleton variant="text" width="40%" height={24} />
                                    <Skeleton variant="badge" width={120} height={24} />
                                </div>
                            </div>
                            <div className="flex gap-6 shrink-0">
                                <div className="space-y-1.5 text-center">
                                    <Skeleton variant="text" width={80} height={24} />
                                    <Skeleton variant="text" width={60} height={12} />
                                </div>
                                <div className="space-y-1.5 text-center">
                                    <Skeleton variant="text" width={60} height={24} />
                                    <Skeleton variant="text" width={60} height={12} />
                                </div>
                            </div>
                        </div>
                        <div className="mt-4">
                            <Skeleton variant="rect" width="100%" height={10} />
                        </div>
                    </div>
                </div>

                {/* Check-in / Check-out Cards skeleton */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-white p-5 rounded-2xl border border-platinum-tint flex items-center gap-3 shadow-sm-1">
                        <Skeleton variant="circle" width={40} height={40} />
                        <div className="space-y-1.5 flex-1">
                            <Skeleton variant="text" width="30%" height={12} />
                            <Skeleton variant="text" width="60%" height={20} />
                        </div>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-platinum-tint flex items-center gap-3 shadow-sm-1">
                        <Skeleton variant="circle" width={40} height={40} />
                        <div className="space-y-1.5 flex-1">
                            <Skeleton variant="text" width="30%" height={12} />
                            <Skeleton variant="text" width="60%" height={20} />
                        </div>
                    </div>
                </div>

                {/* Timeline list container skeleton */}
                <div className="bg-white rounded-2xl border border-platinum-tint shadow-sm-2 overflow-hidden">
                    <div className="px-6 py-4 border-b border-platinum-tint/60">
                        <Skeleton variant="text" width={200} height={20} />
                    </div>
                    <div className="p-6 space-y-6">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="flex gap-4">
                                <Skeleton variant="circle" width={20} height={20} className="mt-2" />
                                <div className="flex-1 bg-cloud-mist p-3.5 rounded-xl border border-outline-gray">
                                    <Skeleton variant="text" width="40%" height={16} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    if (!data) {
        return (
            <div className="max-w-4xl mx-auto text-center py-20">
                <XCircle className="w-16 h-16 text-red-300 mx-auto mb-4" />
                <p className="text-lg font-bold text-midnight-indigo">Không thể tải dữ liệu</p>
                <button onClick={() => navigate(-1)} className="mt-4 text-sm text-action-blue font-bold hover:underline">Quay lại</button>
            </div>
        );
    }

    const inRoom = isCurrentlyInRoom();
    const checkIn = getCheckIn();
    const checkOut = getCheckOut();
    const events = [...(data.timeline?.events || [])].reverse(); // newest first
    const ratio = data.duration?.presentRatio || 0;

    return (
        <div className="max-w-4xl mx-auto space-y-6 animate-fade-in-up">
            {/* Header */}
            <div className="flex items-center gap-3">
                <button
                    onClick={() => navigate(-1)}
                    className="inline-flex items-center gap-1.5 text-slate-blue hover:text-midnight-indigo font-bold text-sm transition-colors"
                >
                    <ArrowLeft className="w-4 h-4" /> Quay lại
                </button>
                <span className="text-platinum-tint">|</span>
                <h1 className="text-lg md:text-xl font-bold text-midnight-indigo">
                    Chi tiết hiện diện
                </h1>
            </div>

            {/* Error alert */}
            {error && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-sm flex items-center gap-3">
                    <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                    <span>{error} (Đang hiển thị dữ liệu mẫu)</span>
                </div>
            )}

            {/* Person Info Card */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-2xl border border-platinum-tint shadow-sm-2 overflow-hidden"
            >
                {/* Top gradient bar */}
                <div className={`h-1.5 ${inRoom ? 'bg-gradient-to-r from-emerald-400 to-emerald-500' : 'bg-gradient-to-r from-slate-300 to-slate-400'}`} />

                <div className="p-6">
                    <div className="flex flex-col md:flex-row justify-between gap-6">
                        {/* Person details */}
                        <div className="flex items-start gap-4">
                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold shrink-0 ${
                                inRoom ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                            }`}>
                                {(data.fullName || '?')[0].toUpperCase()}
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-midnight-indigo">{data.fullName || 'Thành viên'}</h2>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold border flex items-center gap-1 ${
                                        inRoom
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-gray-50 text-gray-600 border-gray-200'
                                    }`}>
                                        {inRoom ? (
                                            <><Activity className="w-3 h-3 animate-pulse" /> Đang trong phòng</>
                                        ) : (
                                            <><LogOut className="w-3 h-3" /> Đã rời phòng</>
                                        )}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Quick stats */}
                        <div className="flex gap-6 flex-wrap">
                            <div className="text-center">
                                <p className="text-2xl font-extrabold text-midnight-indigo">{formatDuration(data.duration?.durationMs)}</p>
                                <p className="text-[10px] font-semibold text-slate-blue mt-0.5 flex items-center gap-1 justify-center">
                                    <Timer className="w-3 h-3" /> Tổng thời gian
                                </p>
                            </div>
                            <div className="text-center">
                                <p className={`text-2xl font-extrabold ${
                                    ratio >= 0.8 ? 'text-emerald-600' : ratio >= 0.5 ? 'text-amber-600' : 'text-red-500'
                                }`}>
                                    {(ratio * 100).toFixed(0)}%
                                </p>
                                <p className="text-[10px] font-semibold text-slate-blue mt-0.5 flex items-center gap-1 justify-center">
                                    <TrendingUp className="w-3 h-3" /> Tỉ lệ có mặt
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Ratio progress bar */}
                    <div className="mt-4 w-full h-2.5 bg-pale-gray rounded-full overflow-hidden">
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${ratio * 100}%` }}
                            transition={{ duration: 1, ease: 'easeOut' }}
                            className={`h-full rounded-full ${
                                ratio >= 0.8 ? 'bg-gradient-to-r from-emerald-400 to-emerald-500' :
                                ratio >= 0.5 ? 'bg-gradient-to-r from-amber-400 to-amber-500' :
                                'bg-gradient-to-r from-red-400 to-red-500'
                            }`}
                        />
                    </div>
                </div>
            </motion.div>

            {/* Check-in / Check-out Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="bg-gradient-to-br from-emerald-50 to-green-50/50 p-5 rounded-2xl border border-emerald-200"
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-emerald-100 rounded-xl">
                            <LogIn className="w-5 h-5 text-emerald-600" />
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider">Check-in đầu tiên</p>
                            <p className="text-lg font-extrabold text-emerald-800">
                                {checkIn ? formatTime(checkIn) : 'Chưa vào'}
                            </p>
                        </div>
                    </div>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className={`p-5 rounded-2xl border ${
                        inRoom
                            ? 'bg-gradient-to-br from-blue-50 to-indigo-50/50 border-blue-200'
                            : 'bg-gradient-to-br from-orange-50 to-amber-50/50 border-amber-200'
                    }`}
                >
                    <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl ${inRoom ? 'bg-blue-100' : 'bg-amber-100'}`}>
                            {inRoom
                                ? <Activity className="w-5 h-5 text-blue-600 animate-pulse" />
                                : <LogOut className="w-5 h-5 text-amber-600" />
                            }
                        </div>
                        <div>
                            <p className={`text-[10px] font-semibold uppercase tracking-wider ${inRoom ? 'text-blue-600' : 'text-amber-600'}`}>
                                {inRoom ? 'Trạng thái' : 'Check-out cuối cùng'}
                            </p>
                            <p className={`text-lg font-extrabold ${inRoom ? 'text-blue-800' : 'text-amber-800'}`}>
                                {inRoom ? 'Còn trong phòng' : (checkOut ? formatTime(checkOut) : 'Chưa rời')}
                            </p>
                        </div>
                    </div>
                </motion.div>
            </div>

            {/* Timeline */}
            <div className="bg-white rounded-2xl border border-platinum-tint shadow-sm-2 overflow-hidden">
                <div className="px-6 py-4 border-b border-platinum-tint/60">
                    <h3 className="font-bold text-sm text-midnight-indigo flex items-center gap-2">
                        <Clock className="w-4 h-4 text-action-blue" />
                        Timeline vào/ra ({events.length} sự kiện)
                    </h3>
                </div>

                {events.length === 0 ? (
                    <div className="p-12 text-center">
                        <Clock className="w-12 h-12 text-steel-gray mx-auto mb-3" />
                        <p className="text-sm text-slate-blue font-semibold">Chưa có dữ liệu vào/ra</p>
                    </div>
                ) : (
                    <div className="p-6">
                        <div className="relative">
                            {/* Vertical line */}
                            <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-gradient-to-b from-action-blue/30 via-platinum-tint to-transparent" />

                            <div className="space-y-0">
                                {events.map((event, idx) => {
                                    const isEnter = event.direction === 'enter';
                                    const isLatest = idx === 0;
                                    return (
                                        <motion.div
                                            key={idx}
                                            initial={{ opacity: 0, x: -20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: idx * 0.06 }}
                                            className="relative pl-14 pb-6"
                                        >
                                            {/* Dot on timeline */}
                                            <div className={`absolute left-3 top-1 w-5 h-5 rounded-full border-2 flex items-center justify-center z-10 ${
                                                isEnter
                                                    ? 'bg-emerald-100 border-emerald-400'
                                                    : 'bg-orange-100 border-orange-400'
                                            } ${isLatest && isEnter ? 'ring-4 ring-emerald-100 animate-pulse-soft' : ''}`}>
                                                {isEnter
                                                    ? <LogIn className="w-2.5 h-2.5 text-emerald-600" />
                                                    : <LogOut className="w-2.5 h-2.5 text-orange-600" />
                                                }
                                            </div>

                                            {/* Event card */}
                                            <div className={`p-3.5 rounded-xl border transition-all ${
                                                isEnter
                                                    ? 'bg-emerald-50/50 border-emerald-200 hover:bg-emerald-50'
                                                    : 'bg-orange-50/50 border-orange-200 hover:bg-orange-50'
                                            }`}>
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                                                            isEnter ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'
                                                        }`}>
                                                            {isEnter ? 'VÀO' : 'RA'}
                                                        </span>
                                                        <span className="text-sm font-bold text-midnight-indigo">
                                                            {formatTime(event.at)}
                                                        </span>
                                                    </div>
                                                    {isLatest && (
                                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-action-blue/10 text-action-blue">
                                                            Mới nhất
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Segments detail (if available) */}
            {data.timeline?.segments?.length > 0 && (
                <div className="bg-white rounded-2xl border border-platinum-tint shadow-sm-1 overflow-hidden">
                    <div className="px-6 py-4 border-b border-platinum-tint/60">
                        <h3 className="font-bold text-sm text-midnight-indigo flex items-center gap-2">
                            <Activity className="w-4 h-4 text-royal-amethyst" />
                            Các phiên hiện diện ({data.timeline.segments.length} phiên)
                        </h3>
                    </div>
                    <div className="divide-y divide-platinum-tint/50">
                        {data.timeline.segments.map((seg, idx) => {
                            const startTime = new Date(seg.start);
                            const endTime = seg.end ? new Date(seg.end) : null;
                            const segDuration = endTime ? endTime - startTime : Date.now() - startTime;

                            return (
                                <motion.div
                                    key={idx}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ delay: idx * 0.08 }}
                                    className="px-6 py-4 flex items-center justify-between hover:bg-cloud-mist/30 transition-colors"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-royal-amethyst/10 flex items-center justify-center text-xs font-bold text-royal-amethyst">
                                            #{data.timeline.segments.length - idx}
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-midnight-indigo">
                                                {formatTime(seg.start)} → {seg.end ? formatTime(seg.end) : (
                                                    <span className="text-emerald-600 animate-pulse">Đang trong phòng</span>
                                                )}
                                            </p>
                                            <p className="text-[10px] text-slate-blue mt-0.5">
                                                Nguồn: {seg.source || 'face_recognition'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-bold text-midnight-indigo">{formatDuration(segDuration)}</p>
                                        <p className="text-[10px] text-slate-blue">thời lượng</p>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserPresenceTimeline;
