import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import {
    Mic, MicOff, Users,
    ArrowLeft, Play,
    PhoneOff, Edit2, Lock, Unlock, MessageSquare, Clock,
    Activity, Sparkles, ShieldAlert, Info
} from 'lucide-react';
import { getMeetingById, startMeeting } from '../../service/employeeServices';
import { getAccessToken } from '../../utils/request';

/**
 * InMeetingRoom - Shared component for Employee, Manager, and Guests.
 * Redesigned for Offline Meetings matching DESIGN.md guidelines (Light Theme, Gilroy typography, no camera).
 */
const InMeetingRoom = ({ isPublic = false }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const activeSpeakerIntervalRef = useRef(null);
    const botReactionIntervalRef = useRef(null);

    // States
    const [loading, setLoading] = useState(true);
    const [meeting, setMeeting] = useState(null);
    const [currentUser, setCurrentUser] = useState(null);
    const [stage, setStage] = useState('lobby'); // 'lobby' | 'active' | 'ended'
    
    // Devices config states (No camera config needed for offline meeting)
    const [isMicEnabled, setIsMicEnabled] = useState(true);
    const [mockVoiceLevel, setMockVoiceLevel] = useState(10);

    // Guest details
    const [guestNameInput, setGuestNameInput] = useState('');
    const [hasEnteredName, setHasEnteredName] = useState(false);

    // Live States
    const [meetingStarted, setMeetingStarted] = useState(false);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [currentAgendaIndex, setCurrentAgendaIndex] = useState(0);
    const [selectedAgendaIndex, setSelectedAgendaIndex] = useState(0);
    const [agendaTimeLeft, setAgendaTimeLeft] = useState(0);
    const [participantsList, setParticipantsList] = useState([]);
    const [activeSpeakerId, setActiveSpeakerId] = useState(null);
    
    // Interactions / Reactions
    const [reactions, setReactions] = useState([]); // Array of { id, emoji, seatIndex }
    const [isReactionsLocked, setIsReactionsLocked] = useState(false);
    const [hostMutedAll, setHostMutedAll] = useState(false);
    const [toastMessage, setToastMessage] = useState(null);
    
    // Renaming modal states
    const [renamingUser, setRenamingUser] = useState(null); // { id, name }
    const [newNameValue, setNewNameValue] = useState('');

    // Alert toast helper
    const showToast = (message) => {
        setToastMessage(message);
        setTimeout(() => setToastMessage(null), 3000);
    };

    // Simulated voice meter for Lobby
    useEffect(() => {
        let levelTimer;
        if (stage === 'lobby' && isMicEnabled) {
            levelTimer = setInterval(() => {
                setMockVoiceLevel(Math.floor(4 + Math.random() * 70));
            }, 100);
        } else {
            setMockVoiceLevel(0);
        }
        return () => clearInterval(levelTimer);
    }, [stage, isMicEnabled]);

    // Load meeting details & user credentials
    useEffect(() => {
        const initRoom = async () => {
            setLoading(true);
            try {
                // Check auth
                const token = getAccessToken();
                const localUserStr = localStorage.getItem('user');
                let userObj = null;

                if (token && localUserStr) {
                    userObj = JSON.parse(localUserStr);
                    setCurrentUser(userObj);
                } else {
                    // Public guest access
                    const defaultGuest = {
                        id: `guest-${Math.floor(Math.random() * 1000)}`,
                        fullName: '',
                        roles: ['GUEST']
                    };
                    setCurrentUser(defaultGuest);
                }

                const res = await getMeetingById(id);
                if (res?.success && res.data) {
                    const data = res.data;
                    setMeeting(data);
                    setMeetingStarted(data.status === 'in_progress');
                    if (data.status === 'in_progress') {
                        setStage('active');
                    }
                    initParticipants(data, userObj);
                } else {
                    throw new Error();
                }
            } catch (err) {
                // Mock local meeting in-progress fallback
                const token = getAccessToken();
                const localUserStr = localStorage.getItem('user');
                let userObj = { id: 'emp-101', fullName: 'Lê Hoàng Hải', roles: ['EMPLOYEE'] };
                
                if (token && localUserStr) {
                    try { userObj = JSON.parse(localUserStr); } catch (e) {}
                } else {
                    userObj = { id: `guest-${Math.floor(Math.random() * 1000)}`, fullName: '', roles: ['GUEST'] };
                }
                setCurrentUser(userObj);

                const mock = {
                    id: id || 'meet-1',
                    title: 'Họp kỹ thuật dự án FE SmarTracking',
                    room: { 
                        roomName: 'Phòng Apollo 101',
                        room_name: 'Phòng Apollo 101'
                    },
                    host: 'Phan Văn Minh',
                    hostId: 'mgr-101', // host ID matches manager mock account
                    host_id: 'mgr-101',
                    status: 'scheduled', // starts as scheduled in lobby
                    recordingEnabled: true,
                    recording_enabled: true,
                    agenda: [
                        { title: 'Khởi động & Demo giao diện', durationMin: 15, orderIndex: 0 },
                        { title: 'Thảo luận API tích hợp thiết bị', durationMin: 30, orderIndex: 1 },
                        { title: 'Chốt phương án & phân công nhiệm vụ', durationMin: 15, orderIndex: 2 }
                    ],
                    participants: [
                        { id: 'mgr-101', fullName: 'Phan Văn Minh', email: 'manager@smarttracking.vn', role: 'HOST' },
                        { id: 'emp-101', fullName: 'Lê Hoàng Hải', email: 'employee@smarttracking.vn', role: 'MEMBER' },
                        { id: 'user-3', fullName: 'Trần Quốc Bảo', email: 'business-admin@smarttracking.vn', role: 'MEMBER' },
                        { id: 'guest-1', fullName: 'Khách 1', email: 'khach1@partner.com', role: 'GUEST' },
                        { id: 'guest-2', fullName: 'Khách 2', email: 'khach2@partner.com', role: 'GUEST' }
                    ]
                };
                setMeeting(mock);
                setMeetingStarted(mock.status === 'in_progress');
                initParticipants(mock, userObj);
            } finally {
                setLoading(false);
            }
        };
        initRoom();
    }, [id]);

    const initParticipants = (data, me) => {
        const hostIdVal = data.host_id || data.hostId;
        let list = data.participants?.map(p => {
            const role = p.id === hostIdVal ? 'HOST' : (p.role || (p.roles?.includes('GUEST') ? 'GUEST' : 'MEMBER'));
            return {
                id: p.id,
                fullName: p.fullName || p.full_name,
                email: p.email,
                role: role,
                isMuted: false
            };
        }) || [];

        // Fallback mock participants for simulation if database returns empty
        if (list.length === 0) {
            list = [
                { id: hostIdVal || 'mgr-101', fullName: 'Phan Văn Minh', email: 'manager@smarttracking.vn', role: 'HOST', isMuted: false },
                { id: 'emp-101', fullName: 'Lê Hoàng Hải', email: 'employee@smarttracking.vn', role: 'MEMBER', isMuted: false },
                { id: 'user-3', fullName: 'Trần Quốc Bảo', email: 'business-admin@smarttracking.vn', role: 'MEMBER', isMuted: false },
                { id: 'guest-1', fullName: 'Khách 1', email: 'khach1@partner.com', role: 'GUEST', isMuted: false },
                { id: 'guest-2', fullName: 'Khách 2', email: 'khach2@partner.com', role: 'GUEST', isMuted: false }
            ];
        }

        // Add logged-in user or guest user to the seating list if not already present
        if (me && me.fullName && !list.some(p => p.id === me.id)) {
            const isGuest = me.roles?.includes('GUEST') || !me.email;
            list.push({
                id: me.id,
                fullName: me.fullName,
                email: me.email || 'guest@public.link',
                role: me.id === hostIdVal ? 'HOST' : (isGuest ? 'GUEST' : 'MEMBER'),
                isMuted: false
            });
        }

        setParticipantsList(list);
        if (data.agenda && data.agenda.length > 0) {
            setAgendaTimeLeft(data.agenda[0].durationMin * 60);
        }
    };

    // Active Meeting Timers
    useEffect(() => {
        let timer;
        if (stage === 'active' && meetingStarted) {
            timer = setInterval(() => {
                setElapsedSeconds(prev => prev + 1);

                // Agenda Countdown
                setAgendaTimeLeft(prev => {
                    if (prev <= 1) {
                        setCurrentAgendaIndex(curr => {
                            if (curr + 1 < meeting.agenda?.length) {
                                setAgendaTimeLeft(meeting.agenda[curr + 1].durationMin * 60);
                                return curr + 1;
                            }
                            return curr;
                        });
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [stage, meetingStarted, meeting]);

    // Active Speaker Auto-Simulation (Bot Speak alternation)
    useEffect(() => {
        if (stage === 'active' && meetingStarted) {
            // Setup Speaker Alternation: pick a random non-muted participant to speak
            activeSpeakerIntervalRef.current = setInterval(() => {
                const unmutedList = participantsList.filter(p => !p.isMuted);
                if (unmutedList.length > 0) {
                    const randomIndex = Math.floor(Math.random() * unmutedList.length);
                    const speaker = unmutedList[randomIndex];
                    setActiveSpeakerId(speaker.id);
                }
            }, 12000);

            // Bot Reaction Simulation: make random bot users send reactions
            botReactionIntervalRef.current = setInterval(() => {
                if (isReactionsLocked) return;
                const botEmojis = ['👏', '❤️', '👍', '🎉', '😂'];
                const randomEmoji = botEmojis[Math.floor(Math.random() * botEmojis.length)];
                
                // pick a bot participant (non-current user)
                const bots = participantsList.filter(p => p.id !== currentUser?.id);
                if (bots.length > 0) {
                    const randomBot = bots[Math.floor(Math.random() * bots.length)];
                    const seatIndex = participantsList.findIndex(p => p.id === randomBot.id);
                    if (seatIndex !== -1) {
                        triggerEmojiReaction(randomEmoji, seatIndex);
                    }
                }
            }, 7000);
        }

        return () => {
            if (activeSpeakerIntervalRef.current) clearInterval(activeSpeakerIntervalRef.current);
            if (botReactionIntervalRef.current) clearInterval(botReactionIntervalRef.current);
        };
    }, [stage, meetingStarted, participantsList, currentUser, isReactionsLocked]);

    // Handle Start Meeting (Host action)
    const handleStartMeeting = async () => {
        try {
            await startMeeting(meeting.id);
            setMeetingStarted(true);
            setStage('active');
        } catch {
            setMeetingStarted(true);
            setStage('active');
        }
    };

    // Lobby Name Submission for Guest
    const handleEnterAsGuest = () => {
        if (!guestNameInput.trim()) {
            showToast("Vui lòng nhập tên của bạn.");
            return;
        }
        
        // Add guest into the active participant list
        const updatedUser = { ...currentUser, fullName: guestNameInput };
        setCurrentUser(updatedUser);
        setHasEnteredName(true);

        const newGuestObj = {
            id: currentUser.id,
            fullName: guestNameInput,
            email: 'guest@public.link',
            role: 'GUEST',
            isMuted: false
        };
        setParticipantsList(prev => [...prev, newGuestObj]);
        showToast(`Sẵn sàng tham gia phòng chờ với tư cách: ${guestNameInput}`);
    };

    // Next agenda section
    const handleNextAgenda = () => {
        if (currentAgendaIndex + 1 < meeting.agenda?.length) {
            setCurrentAgendaIndex(prev => prev + 1);
            setAgendaTimeLeft(meeting.agenda[currentAgendaIndex + 1].durationMin * 60);
            showToast("Đã chuyển tiếp mục Agenda tiếp theo!");
        }
    };

    // User triggers local Microphone toggle
    const handleToggleLocalMic = () => {
        if (hostMutedAll && !isHostRole()) {
            showToast("Microphone đã bị khóa bởi Host cuộc họp.");
            return;
        }
        setIsMicEnabled(prev => {
            const next = !prev;
            updateParticipantState(currentUser.id, { isMuted: !next });
            return next;
        });
    };

    // Action of local user requesting to speak
    const handleRequestSpeak = () => {
        if (isMicEnabled && (!hostMutedAll || isHostRole())) {
            setActiveSpeakerId(currentUser.id);
            showToast("Bạn đang phát biểu!");
        } else {
            showToast("Vui lòng bật mic trước khi phát biểu.");
        }
    };

    // Reaction click
    const handleSendReaction = (emoji) => {
        if (isReactionsLocked && !isHostRole()) {
            showToast("Tính năng thả cảm xúc đã bị khóa bởi Host.");
            return;
        }
        const seatIndex = participantsList.findIndex(p => p.id === currentUser.id);
        if (seatIndex !== -1) {
            triggerEmojiReaction(emoji, seatIndex);
        }
    };

    const triggerEmojiReaction = (emoji, seatIndex) => {
        const id = `${Date.now()}-${Math.random()}`;
        setReactions(prev => [...prev, { id, emoji, seatIndex }]);
        
        // Remove after animation completes (2s)
        setTimeout(() => {
            setReactions(prev => prev.filter(r => r.id !== id));
        }, 2000);
    };

    // Update individual participant attributes locally
    const updateParticipantState = (id, fields) => {
        setParticipantsList(prev => prev.map(p => {
            if (p.id === id) {
                return { ...p, ...fields };
            }
            return p;
        }));
    };

    // Host Action: Mute All
    const handleMuteAll = () => {
        const nextState = !hostMutedAll;
        setHostMutedAll(nextState);
        setParticipantsList(prev => prev.map(p => {
            if (p.role !== 'HOST') {
                return { ...p, isMuted: nextState };
            }
            return p;
        }));
        if (nextState) {
            setIsMicEnabled(false);
            showToast("Host đã tắt micro của tất cả mọi người.");
        } else {
            showToast("Host đã mở khóa micro phòng họp.");
        }
    };

    // Host Action: Lock/Unlock reactions
    const handleToggleLockReactions = () => {
        setIsReactionsLocked(prev => !prev);
        showToast(!isReactionsLocked ? "Đã khóa tính năng thả cảm xúc." : "Đã mở khóa tính năng thả cảm xúc.");
    };

    // Host Action: Mute individual user
    const handleMuteIndividual = (userId) => {
        setParticipantsList(prev => prev.map(p => {
            if (p.id === userId) {
                const nextState = !p.isMuted;
                if (userId === currentUser.id) {
                    setIsMicEnabled(!nextState);
                }
                return { ...p, isMuted: nextState };
            }
            return p;
        }));
        showToast("Đã thay đổi trạng thái Micro của thành viên.");
    };

    // Guest/Host Action: Open Rename Modal
    const handleOpenRenameModal = (user) => {
        setRenamingUser(user);
        setNewNameValue(user.fullName || '');
    };

    // Submit user rename
    const handleSubmitRename = () => {
        if (!newNameValue.trim()) {
            showToast("Vui lòng nhập tên hợp lệ.");
            return;
        }
        updateParticipantState(renamingUser.id, { fullName: newNameValue });
        if (renamingUser.id === currentUser.id) {
            setCurrentUser(prev => ({ ...prev, fullName: newNameValue }));
        }
        showToast(`Đã đổi tên thành công: ${newNameValue}`);
        setRenamingUser(null);
    };

    // Check host authorization
    const isHostRole = () => {
        if (!currentUser || !meeting) return false;
        const myId = currentUser.id;
        const hostId = meeting.host_id || meeting.hostId;
        return myId === hostId || currentUser.roles?.includes('MANAGER');
    };

    const handleExitMeeting = () => {
        setStage('ended');
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-[#F8F9FB] font-sans">
                <div className="w-12 h-12 border-4 border-[#006BFF] border-t-transparent rounded-full animate-spin" />
                <p className="mt-4 text-[#476788] text-sm font-semibold">Đang kết nối phòng họp SmarTracking...</p>
            </div>
        );
    }

    const getColorsByInitial = (char) => {
        const uppercase = (char || 'K').toUpperCase();
        const code = uppercase.charCodeAt(0) % 5;
        const themes = [
            'from-[#ffa600]/80 to-[#ffa600] text-white',
            'from-[#006BFF]/80 to-[#006BFF] text-white',
            'from-[#8247f5]/80 to-[#8247f5] text-white',
            'from-[#BB32D5]/80 to-[#BB32D5] text-white',
            'from-[#0099ff]/80 to-[#0099ff] text-white'
        ];
        return themes[code];
    };

    return (
        <div className="w-full min-h-screen bg-[#F8F9FB] text-[#0A0A0A] flex flex-col font-sans select-none overflow-x-hidden pb-10">
            {/* Custom CSS for Reaction and Speaker Glow animations */}
            <style>{`
                @keyframes floatEmoji {
                    0% { transform: translateY(0) scale(0.7); opacity: 0; }
                    15% { opacity: 1; transform: translateY(-20px) scale(1.3); }
                    100% { transform: translateY(-110px) scale(0.9); opacity: 0; }
                }
                .animate-float-emoji {
                    animation: floatEmoji 2.2s cubic-bezier(0.1, 0.8, 0.3, 1) forwards;
                }
                @keyframes soundwave {
                    0%, 100% { height: 4px; }
                    50% { height: 16px; }
                }
                .soundbar {
                    display: inline-block;
                    width: 2.5px;
                    background-color: #006BFF;
                    margin: 0 1px;
                    animation: soundwave 0.8s ease-in-out infinite;
                }
                .soundbar:nth-child(2) { animation-delay: 0.15s; }
                .soundbar:nth-child(3) { animation-delay: 0.3s; }
                
                @keyframes pulseBlue {
                    0%, 100% { box-shadow: 0 0 0 0px rgba(0, 107, 255, 0.4); }
                    50% { box-shadow: 0 0 0 8px rgba(0, 107, 255, 0.2); }
                }
                .active-speaker-glow {
                    animation: pulseBlue 2s infinite;
                }
            `}</style>

            {/* Notification Toast */}
            <AnimatePresence>
                {toastMessage && (
                    <div className="fixed top-5 left-5 right-5 sm:left-auto z-[9999] bg-[#0B3558] text-white px-5 py-3.5 rounded-xl shadow-lg flex items-center gap-3 text-xs font-bold max-w-sm mx-auto border border-[#E7EDF6]/20">
                        <Sparkles className="w-5 h-5 text-[#ffa600] shrink-0" />
                        <span>{toastMessage}</span>
                    </div>
                )}
            </AnimatePresence>

            {/* STAGE A: LOBBY SCREEN (Brand Compliant Light Mode) */}
            {stage === 'lobby' && (
                <div className="flex-1 flex flex-col items-center justify-center p-6 max-w-4xl mx-auto w-full mt-8">
                    {/* Brand Banner */}
                    <div className="text-center mb-8 space-y-3">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-[#E7EDF6] text-[#004EBA] rounded-full text-[10px] font-extrabold uppercase tracking-wider">
                            <Sparkles className="w-3.5 h-3.5" /> SmarTracking Smart Room
                        </div>
                        <h1 className="text-3xl font-extrabold text-[#0B3558] tracking-tight">Phòng Chờ Cuộc Họp</h1>
                        <p className="text-sm text-[#476788]">
                            Phòng họp: <strong className="text-[#0B3558]">{meeting.room?.roomName || meeting.room?.room_name}</strong>
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full bg-white p-8 rounded-2xl border border-[#D4E0ED] shadow-[rgba(71,103,136,0.04)_0px_4px_5px_0px,rgba(71,103,136,0.03)_0px_8px_15px_0px,rgba(71,103,136,0.08)_0px_30px_50px_0px]">
                        
                        {/* Left: Interactive Micro Level Test Interface (Offline Meeting Context) */}
                        <div className="flex flex-col items-center justify-center space-y-6 bg-[#F8F9FB] rounded-xl p-6 border border-[#E7EDF6]">
                            <div className="text-center space-y-1">
                                <h3 className="font-bold text-sm text-[#0B3558] flex items-center gap-1.5 justify-center">
                                    <Mic className="w-4 h-4 text-[#006BFF]" /> Kiểm Tra Âm Thanh Thiết Bị
                                </h3>
                                <p className="text-[11px] text-[#476788]">Nói vào micro để kiểm tra mức âm lượng phòng họp offline.</p>
                            </div>

                            {/* Voice Level Decibel Meter */}
                            <div className="w-full space-y-2">
                                <div className="flex justify-between text-[10px] font-mono text-[#476788]">
                                    <span>Mute</span>
                                    <span>Đang nói</span>
                                    <span>Quá tải</span>
                                </div>
                                <div className="w-full h-4 bg-[#E7EDF6] rounded-full overflow-hidden p-0.5 border border-[#D4E0ED] flex items-center">
                                    <div 
                                        className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-[#006BFF] rounded-full transition-all duration-75"
                                        style={{ width: `${isMicEnabled ? mockVoiceLevel : 0}%` }}
                                    />
                                </div>
                            </div>

                            {/* Mic controls */}
                            <div className="flex flex-col items-center gap-3">
                                <button
                                    onClick={handleToggleLocalMic}
                                    className={`px-6 py-2.5 rounded-full border text-xs font-bold transition-all flex items-center gap-2 shadow-sm ${
                                        isMicEnabled 
                                            ? 'bg-white hover:bg-[#F8F9FB] border-[#D4E0ED] text-[#0B3558]' 
                                            : 'bg-[#E7EDF6] hover:bg-[#D4E0ED] border-[#D4E0ED] text-[#476788]'
                                    }`}
                                >
                                    {isMicEnabled ? (
                                        <><Mic className="w-4 h-4 text-emerald-500" /> Micro đang Bật</>
                                    ) : (
                                        <><MicOff className="w-4 h-4 text-red-500" /> Micro đang Tắt</>
                                    )}
                                </button>
                                <span className="text-[10px] text-[#476788] italic">
                                    {isMicEnabled ? 'Âm thanh thu phát đang hoạt động' : 'Đã ngắt kết nối tiếng'}
                                </span>
                            </div>
                        </div>

                        {/* Right: Joining Panel details */}
                        <div className="flex flex-col justify-between py-2">
                            {currentUser?.roles?.includes('GUEST') && !hasEnteredName ? (
                                // Guest Name Request Setup
                                <div className="space-y-4 text-left my-auto">
                                    <div className="space-y-1">
                                        <h3 className="font-bold text-sm text-[#0B3558]">Bạn đang tham gia với tư cách Khách mời</h3>
                                        <p className="text-[11px] text-[#476788]">Vui lòng nhập tên của bạn để hiển thị trong sơ đồ vị trí phòng họp.</p>
                                    </div>
                                    <div className="space-y-3">
                                        <input
                                            type="text"
                                            value={guestNameInput}
                                            onChange={(e) => setGuestNameInput(e.target.value)}
                                            placeholder="Tên của bạn... (Ví dụ: Đối tác A)"
                                            maxLength={30}
                                            className="w-full bg-[#F8F9FB] border border-[#D4E0ED] rounded-lg px-4 py-3 text-xs focus:outline-none focus:border-[#006BFF] focus:ring-1 focus:ring-[#006BFF] text-[#0A0A0A] font-medium"
                                            onKeyDown={(e) => e.key === 'Enter' && handleEnterAsGuest()}
                                        />
                                        <button
                                            onClick={handleEnterAsGuest}
                                            className="w-full py-3 bg-[#006BFF] hover:bg-[#004EBA] text-white font-extrabold text-xs rounded-lg shadow-sm transition-all"
                                        >
                                            Xác nhận tên khách
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                // Joining Status state info
                                <div className="space-y-6 text-left my-auto">
                                    <div className="space-y-2 border-b border-[#E7EDF6] pb-4">
                                        <span className="text-[10px] text-[#476788] font-bold uppercase tracking-wider block">Người tham dự</span>
                                        <p className="text-base font-extrabold text-[#0B3558]">
                                            {currentUser?.fullName || "Khách mời"}
                                        </p>
                                        <span className="inline-flex px-2.5 py-0.5 bg-[#E7EDF6] text-[#004EBA] text-[10px] font-bold rounded-full border border-[#D4E0ED]">
                                            Vai trò: {isHostRole() ? 'HOST (Quản trị viên)' : (currentUser?.roles?.includes('GUEST') ? 'GUEST (Khách)' : 'MEMBER (Thành viên)')}
                                        </span>
                                    </div>

                                    {/* Action message */}
                                    <div className="space-y-3">
                                        {isHostRole() ? (
                                            <>
                                                <p className="text-xs text-[#476788] leading-relaxed">
                                                    Chào mừng Host! Cuộc họp đang chờ bạn khởi chạy. Hãy bấm nút dưới đây để chính thức mở phòng.
                                                </p>
                                                <button
                                                    onClick={handleStartMeeting}
                                                    className="w-full py-3 bg-[#006BFF] hover:bg-[#004EBA] text-white font-extrabold text-xs rounded-lg shadow-md transition-all flex items-center justify-center gap-1.5"
                                                >
                                                    <Play className="w-4 h-4 fill-white" /> Khởi chạy cuộc họp ngay
                                                </button>
                                            </>
                                        ) : (
                                            <div className="flex flex-col items-center p-5 bg-[#F8F9FB] rounded-xl border border-[#E7EDF6] text-center gap-3">
                                                <div className="relative w-8 h-8 flex items-center justify-center">
                                                    <div className="absolute w-full h-full border-2 border-[#006BFF] border-t-transparent rounded-full animate-spin" />
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-xs font-bold text-[#0B3558]">Đang chờ Host bắt đầu cuộc họp...</p>
                                                    <p className="text-[10px] text-[#476788]">Giao diện sẽ tự động chuyển vào khi cuộc họp khởi chạy.</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <button
                        onClick={() => navigate(-1)}
                        className="mt-6 text-xs text-[#476788] hover:text-[#0B3558] flex items-center gap-1 transition-all"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Quay lại chi tiết cuộc họp
                    </button>
                </div>
            )}

            {/* STAGE B: ACTIVE MEETING ROOM (Light Mode Premium) */}
            {stage === 'active' && (
                <div className="flex-1 flex flex-col lg:flex-row gap-6 p-4 sm:p-6 max-w-7xl mx-auto w-full select-none">
                    
                    {/* LEFT SECTION: AGENDA TIMELINE & DETAIL READER (2/3 width) */}
                    <div className="flex-1 flex flex-col space-y-6">
                        
                        {/* Seating Arena Header */}
                        <div className="flex items-center justify-between border-b border-[#D4E0ED] pb-3 bg-white px-5 py-4 rounded-xl border shadow-sm">
                            <div className="text-left space-y-1">
                                <h1 className="text-base sm:text-lg font-bold text-[#0B3558] leading-tight flex items-center gap-2">
                                    <Activity className="w-4 h-4 text-emerald-500" />
                                    {meeting.title}
                                </h1>
                                <p className="text-xs text-[#476788] flex items-center gap-1.5">
                                    <span>Vị trí: <strong className="text-[#0B3558]">{meeting.room?.roomName || meeting.room?.room_name}</strong></span>
                                    <span>•</span>
                                    <span className="font-mono text-[#006BFF] bg-[#E7EDF6] px-2 py-0.5 rounded font-bold">
                                        Thời gian: {Math.floor(elapsedSeconds / 60).toString().padStart(2, '0')}:{(elapsedSeconds % 60).toString().padStart(2, '0')}
                                    </span>
                                </p>
                            </div>

                            {meeting.recordingEnabled && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-50 border border-red-200 text-red-600 font-extrabold text-[10px] rounded-full">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                    ĐANG GHI ÂM (OFFLINE)
                                </span>
                            )}
                        </div>

                        {/* Interactive Grid: Agenda List & Detailed Reader */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                            
                            {/* Agenda List Card */}
                            <div className="bg-white p-5 rounded-xl border border-[#D4E0ED] flex flex-col space-y-3 shadow-[rgba(71,103,136,0.04)_0px_4px_5px_0px,rgba(71,103,136,0.03)_0px_8px_15px_0px,rgba(71,103,136,0.08)_0px_30px_50px_0px]">
                                <h3 className="text-xs font-extrabold text-[#0B3558] uppercase tracking-wider flex items-center gap-2 border-b border-[#E7EDF6] pb-3 mb-1">
                                    <Clock className="w-4.5 h-4.5 text-[#006BFF]" />
                                    Chương trình Agenda
                                </h3>
                                <p className="text-[11px] text-[#476788] italic pb-1">Bấm vào từng phần để đọc nội dung thảo luận chi tiết:</p>
                                
                                <div className="space-y-3 overflow-y-auto max-h-[340px] pr-1">
                                    {meeting.agenda?.map((item, index) => {
                                        const isActive = index === currentAgendaIndex;
                                        const isSelected = index === selectedAgendaIndex;
                                        return (
                                            <div
                                                key={index}
                                                onClick={() => setSelectedAgendaIndex(index)}
                                                className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all duration-200 ${
                                                    isActive 
                                                        ? 'border-[#006BFF] bg-[#006BFF]/5 shadow-sm' 
                                                        : isSelected
                                                        ? 'border-[#8247f5] bg-[#8247f5]/5'
                                                        : 'border-[#D4E0ED] hover:bg-[#F8F9FB]'
                                                }`}
                                            >
                                                <div className="flex justify-between items-start gap-2">
                                                    <span className="text-[9px] font-bold text-[#476788] block">Mục {index + 1}</span>
                                                    {isActive && (
                                                        <span className="px-2 py-0.5 bg-[#006BFF] text-white text-[8px] font-extrabold rounded-full uppercase tracking-wider">
                                                            Đang chạy
                                                        </span>
                                                    )}
                                                </div>
                                                <h4 className="font-extrabold text-[#0B3558] text-xs sm:text-sm mt-1 leading-snug truncate">
                                                    {item.title}
                                                </h4>
                                                <div className="flex justify-between items-center mt-3">
                                                    <span className="text-[10px] text-[#476788] font-medium">{item.durationMin} phút</span>
                                                    {isActive && (
                                                        <span className="text-[10px] font-mono text-[#006BFF] font-bold">
                                                            Còn {Math.floor(agendaTimeLeft / 60)}:{(agendaTimeLeft % 60).toString().padStart(2, '0')}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {(!meeting.agenda || meeting.agenda.length === 0) && (
                                        <p className="text-xs text-[#476788] italic text-center py-8">Không có danh sách chương trình họp.</p>
                                    )}
                                </div>
                            </div>

                            {/* Detailed Reader Card */}
                            <div className="bg-white p-5 rounded-xl border border-[#D4E0ED] flex flex-col justify-between shadow-[rgba(71,103,136,0.04)_0px_4px_5px_0px,rgba(71,103,136,0.03)_0px_8px_15px_0px,rgba(71,103,136,0.08)_0px_30px_50px_0px]">
                                {meeting.agenda && meeting.agenda[selectedAgendaIndex] ? (
                                    <div className="space-y-4 text-left">
                                        <div className="border-b border-[#E7EDF6] pb-3">
                                            <span className="text-[9px] font-extrabold text-[#004EBA] bg-[#E7EDF6] px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                                                Nội dung Mục {selectedAgendaIndex + 1}
                                            </span>
                                            <h3 className="font-extrabold text-[#0B3558] text-base mt-2.5 leading-snug">
                                                {meeting.agenda[selectedAgendaIndex].title}
                                            </h3>
                                            <p className="text-[11px] text-[#476788] mt-1.5 flex items-center gap-1">
                                                <Clock className="w-3.5 h-3.5 text-[#476788]" /> Thời gian phân bổ: {meeting.agenda[selectedAgendaIndex].durationMin} phút
                                            </p>
                                        </div>
                                        <div className="space-y-2">
                                            <span className="text-[10px] font-bold text-[#476788] uppercase tracking-wider block">Mục tiêu & Tóm tắt:</span>
                                            <p className="text-xs text-[#0A0A0A] leading-relaxed bg-[#F8F9FB] p-3 rounded-lg border border-[#E7EDF6] font-medium min-h-[140px]">
                                                {meeting.agenda[selectedAgendaIndex].description || 'Rà soát chi tiết nội dung chương trình họp offline theo kế hoạch đã phân công.'}
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center py-16 text-[#476788]">
                                        <Info className="w-8 h-8 mx-auto text-[#D4E0ED] mb-2" />
                                        <p className="text-xs font-medium italic">Vui lòng chọn một mục Agenda để đọc chi tiết.</p>
                                    </div>
                                )}

                                {isHostRole() && selectedAgendaIndex !== currentAgendaIndex && meeting.agenda && meeting.agenda[selectedAgendaIndex] && (
                                    <button
                                        onClick={() => {
                                            setCurrentAgendaIndex(selectedAgendaIndex);
                                            setAgendaTimeLeft(meeting.agenda[selectedAgendaIndex].durationMin * 60);
                                            showToast(`Đã đồng bộ chuyển đổi cuộc họp sang mục Agenda ${selectedAgendaIndex + 1}!`);
                                        }}
                                        className="mt-4 w-full py-2.5 bg-[#006BFF] hover:bg-[#004EBA] text-white rounded-lg text-xs font-extrabold transition-all shadow-sm flex items-center justify-center gap-1"
                                    >
                                        <Play className="w-3.5 h-3.5 fill-white" /> Đồng bộ chương trình họp đến mục này
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Interactive Meeting bottom control toolbar */}
                        <div className="bg-white p-4 rounded-xl border border-[#D4E0ED] flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                            
                            {/* Device buttons toggles */}
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={handleToggleLocalMic}
                                    className={`px-4 py-2.5 rounded-lg border text-xs font-bold transition-all flex items-center gap-2 ${
                                        isMicEnabled 
                                            ? 'bg-white hover:bg-[#F8F9FB] border-[#D4E0ED] text-[#0B3558] shadow-sm' 
                                            : 'bg-red-50 hover:bg-red-100 border-red-200 text-red-600'
                                    }`}
                                >
                                    {isMicEnabled ? (
                                        <><Mic className="w-4 h-4 text-emerald-500" /> Mic: Đang bật</>
                                    ) : (
                                        <><MicOff className="w-4 h-4 text-red-500" /> Mic: Đang tắt</>
                                    )}
                                </button>

                                <button
                                    onClick={handleRequestSpeak}
                                    className="px-4 py-2.5 bg-[#006BFF] hover:bg-[#004EBA] text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                                >
                                    <MessageSquare className="w-4 h-4" /> Phát biểu
                                </button>
                            </div>

                            {/* Reactions Toolbar */}
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] text-[#476788] font-bold uppercase tracking-wider mr-1 hidden sm:inline">Thả Cảm xúc:</span>
                                {['👏', '❤️', '👍', '🎉', '😂'].map(emoji => (
                                    <button
                                        key={emoji}
                                        onClick={() => handleSendReaction(emoji)}
                                        disabled={isReactionsLocked && !isHostRole()}
                                        className="p-2.5 bg-[#F8F9FB] hover:bg-[#E7EDF6] border border-[#D4E0ED] text-base rounded-lg transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        {emoji}
                                    </button>
                                ))}
                            </div>

                            {/* Leave meeting button */}
                            <button
                                onClick={handleExitMeeting}
                                className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-extrabold shadow-sm transition-all flex items-center gap-2"
                            >
                                <PhoneOff className="w-4 h-4" /> Rời phòng
                            </button>

                        </div>

                    </div>

                    {/* RIGHT SECTION: SIDEBAR WITH PARTICIPANTS LIST & HOST CONTROLS (1/3 width) */}
                    <div className="w-full lg:w-80 flex flex-col space-y-6">
                        
                        {/* Seating Grid replacement: Participant List Card */}
                        <div className="bg-white p-5 rounded-xl border border-[#D4E0ED] text-left shadow-[rgba(71,103,136,0.04)_0px_4px_5px_0px,rgba(71,103,136,0.03)_0px_8px_15px_0px,rgba(71,103,136,0.08)_0px_30px_50px_0px] flex flex-col space-y-3">
                            <h3 className="text-xs font-extrabold text-[#0B3558] uppercase tracking-wider border-b border-[#E7EDF6] pb-3 flex items-center justify-between">
                                <span className="flex items-center gap-2">
                                    <Users className="w-4.5 h-4.5 text-[#006BFF]" />
                                    Thành viên tham dự
                                </span>
                                <span className="text-[10px] font-mono font-bold bg-[#E7EDF6] text-[#004EBA] px-2 py-0.5 rounded-full">
                                    {participantsList.length} người
                                </span>
                            </h3>

                            <div className="space-y-2.5 overflow-y-auto max-h-[300px] pr-1">
                                {participantsList.map((participant, index) => {
                                    const isUserActiveSpeaker = activeSpeakerId === participant.id;
                                    const isSelf = participant.id === currentUser?.id;
                                    
                                    return (
                                        <div 
                                            key={participant.id} 
                                            className={`flex items-center justify-between p-2.5 rounded-xl border transition-all duration-200 relative overflow-visible ${
                                                isUserActiveSpeaker && !participant.isMuted
                                                    ? 'border-[#006BFF] bg-[#006BFF]/5 shadow-sm'
                                                    : 'border-[#E7EDF6]/60 bg-[#F8F9FB]/60 hover:bg-[#F8F9FB]'
                                            }`}
                                        >
                                            {/* Floating reactions emitter container for this specific user row */}
                                            <div className="absolute top-0 left-4 w-0 h-0 overflow-visible z-30 pointer-events-none">
                                                {reactions
                                                    .filter(r => r.seatIndex === index)
                                                    .map(r => (
                                                        <span key={r.id} className="text-3xl animate-float-emoji absolute">
                                                            {r.emoji}
                                                        </span>
                                                    ))}
                                            </div>

                                            <div className="flex items-center gap-2.5 min-w-0">
                                                {/* Avatar */}
                                                <div className={`relative w-8.5 h-8.5 rounded-full bg-gradient-to-tr ${
                                                    getColorsByInitial(participant.fullName)
                                                } flex items-center justify-center text-xs font-bold select-none shrink-0 shadow-sm`}>
                                                    {participant.fullName?.charAt(0).toUpperCase() || 'K'}
                                                    {isUserActiveSpeaker && !participant.isMuted && (
                                                        <div className="absolute inset-[-2px] rounded-full ring-2 ring-[#006BFF] animate-ping opacity-75" />
                                                    )}
                                                </div>
                                                
                                                {/* Name and Role */}
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-[11px] font-bold text-[#0B3558] truncate">{participant.fullName}</span>
                                                        {isSelf && <span className="text-[8px] text-[#476788] italic shrink-0">(Bạn)</span>}
                                                    </div>
                                                    <span className={`text-[8px] font-bold uppercase tracking-wider block ${
                                                        participant.role === 'HOST' ? 'text-[#8247f5]' : (participant.role === 'GUEST' ? 'text-[#ffa600]' : 'text-[#476788]')
                                                    }`}>
                                                        {participant.role}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Speaking / Mic badge */}
                                            <div className="flex items-center gap-1 shrink-0">
                                                {/* Rename trigger */}
                                                {(isSelf || (isHostRole() && participant.role === 'GUEST')) && (
                                                    <button 
                                                        onClick={() => handleOpenRenameModal(participant)}
                                                        className="p-1 hover:bg-[#E7EDF6] text-[#006BFF] hover:text-[#004EBA] rounded-md transition-all"
                                                        title="Đổi tên"
                                                    >
                                                        <Edit2 className="w-3 h-3" />
                                                    </button>
                                                )}
                                                
                                                {participant.isMuted ? (
                                                    <span className="p-1 text-red-500 bg-red-50 rounded" title="Đang tắt Mic">
                                                        <MicOff className="w-3.5 h-3.5" />
                                                    </span>
                                                ) : isUserActiveSpeaker ? (
                                                    <span className="p-1 text-emerald-500 bg-emerald-50 rounded flex gap-0.5 items-center justify-center" title="Đang nói">
                                                        <span className="soundbar !h-3.5" />
                                                        <span className="soundbar !h-3.5" />
                                                        <span className="soundbar !h-3.5" />
                                                    </span>
                                                ) : (
                                                    <span className="p-1 text-emerald-500 bg-emerald-50 rounded" title="Mic đang mở">
                                                        <Mic className="w-3.5 h-3.5" />
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Host Controls Section */}
                        {isHostRole() && (
                            <div className="bg-white p-5 rounded-xl border border-[#D4E0ED] text-left space-y-4 shadow-[rgba(71,103,136,0.04)_0px_4px_5px_0px,rgba(71,103,136,0.03)_0px_8px_15px_0px,rgba(71,103,136,0.08)_0px_30px_50px_0px]">
                                <h3 className="text-xs font-extrabold text-[#8247f5] uppercase tracking-wider border-b border-[#E7EDF6] pb-3 flex items-center gap-2">
                                    <ShieldAlert className="w-4.5 h-4.5 text-[#8247f5]" />
                                    Bảng quản trị Host
                                </h3>

                                <div className="space-y-2">
                                    {/* Mute All microphones */}
                                    <button
                                        onClick={handleMuteAll}
                                        className={`w-full py-2.5 border rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm ${
                                            hostMutedAll 
                                                ? 'bg-red-550 border-red-200 text-red-600 hover:bg-red-100' 
                                                : 'bg-white hover:bg-[#F8F9FB] border-[#D4E0ED] text-[#0B3558]'
                                        }`}
                                    >
                                        {hostMutedAll ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                                        {hostMutedAll ? "Mở khóa Mic cả phòng" : "Cấm bật Mic cả phòng"}
                                    </button>

                                    {/* Lock Reactions */}
                                    <button
                                        onClick={handleToggleLockReactions}
                                        className={`w-full py-2.5 border rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm ${
                                            isReactionsLocked 
                                                ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100' 
                                                : 'bg-white hover:bg-[#F8F9FB] border-[#D4E0ED] text-[#0B3558]'
                                        }`}
                                    >
                                        {isReactionsLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                                        {isReactionsLocked ? "Cho phép thả Reactions" : "Khóa quyền thả Reactions"}
                                    </button>
                                </div>

                                {/* Participant mic control list */}
                                <div className="space-y-2 pt-3 border-t border-[#E7EDF6]">
                                    <span className="text-[10px] font-bold text-[#476788] uppercase tracking-wider block mb-1">Cấp tiếng từng người</span>
                                    <div className="max-h-[140px] overflow-y-auto space-y-1.5 pr-1">
                                        {participantsList.map(member => (
                                            <div key={member.id} className="flex justify-between items-center p-2 bg-[#F8F9FB] rounded-lg border border-[#D4E0ED]/60">
                                                <span className="text-xs font-bold text-[#0B3558] truncate max-w-[120px]">{member.fullName}</span>
                                                <button
                                                    onClick={() => handleMuteIndividual(member.id)}
                                                    className={`p-1.5 rounded-lg border transition-all ${
                                                        member.isMuted 
                                                            ? 'bg-red-50 border-red-100 text-red-500 hover:bg-red-100' 
                                                            : 'bg-emerald-50 border-emerald-100 text-emerald-600 hover:bg-emerald-100'
                                                    }`}
                                                    title={member.isMuted ? 'Bỏ cấm Mic' : 'Cấm Mic'}
                                                >
                                                    {member.isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* STAGE C: ENDED SCREEN (Light Mode styled) */}
            {stage === 'ended' && (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto w-full mt-16">
                    <div className="p-8 bg-white border border-[#D4E0ED] rounded-2xl space-y-6 shadow-[rgba(71,103,136,0.04)_0px_4px_5px_0px,rgba(71,103,136,0.03)_0px_8px_15px_0px,rgba(71,103,136,0.08)_0px_30px_50px_0px]">
                        <div className="w-16 h-16 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto border border-red-200">
                            <PhoneOff className="w-8 h-8" />
                        </div>
                        <div className="space-y-2">
                            <h2 className="text-xl font-extrabold text-[#0B3558]">Bạn đã rời cuộc họp</h2>
                            <p className="text-xs text-[#476788] leading-relaxed">
                                Cảm ơn bạn đã tham gia buổi họp thảo luận tại SmarTracking. Toàn bộ báo cáo điểm danh, file ghi âm cuộc họp offline và bản dịch transcript đang được đồng bộ và lưu trữ.
                            </p>
                        </div>
                        <div className="pt-2">
                            <button
                                onClick={() => navigate(-1)}
                                className="w-full py-3 bg-[#006BFF] hover:bg-[#004EBA] text-white font-extrabold text-xs rounded-lg shadow-sm transition-all"
                            >
                                Quay lại trang cuộc họp
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* RENAME MODAL POPUP (Light Mode styled) */}
            <AnimatePresence>
                {renamingUser && (
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#0B3558]/30 backdrop-blur-sm">
                        <div className="bg-white border border-[#D4E0ED] rounded-xl shadow-2xl max-w-sm w-full p-6 space-y-4 text-left">
                            <div className="flex items-center justify-between border-b border-[#E7EDF6] pb-2">
                                <h3 className="font-extrabold text-sm text-[#0B3558]">Đổi tên hiển thị</h3>
                                <button 
                                    onClick={() => setRenamingUser(null)}
                                    className="text-[#476788] hover:text-[#0B3558] text-xs font-bold"
                                >
                                    Đóng
                                </button>
                            </div>
                            <div className="space-y-3">
                                <p className="text-[11px] text-[#476788] leading-relaxed">
                                    Thay đổi cách hiển thị tên của {renamingUser.id === currentUser.id ? 'bạn' : 'khách này'} trong sơ đồ vị trí phòng họp:
                                </p>
                                <input
                                    type="text"
                                    value={newNameValue}
                                    onChange={(e) => setNewNameValue(e.target.value)}
                                    maxLength={30}
                                    className="w-full bg-[#F8F9FB] border border-[#D4E0ED] rounded-lg px-3 py-2.5 text-xs focus:outline-none focus:border-[#006BFF] focus:ring-1 focus:ring-[#006BFF] text-[#0A0A0A] font-medium"
                                    placeholder="Nhập tên mới..."
                                    onKeyDown={(e) => e.key === 'Enter' && handleSubmitRename()}
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button
                                    onClick={() => setRenamingUser(null)}
                                    className="px-4 py-2 border border-[#D4E0ED] text-[#476788] hover:bg-[#F8F9FB] rounded-lg text-[10.5px] font-bold"
                                >
                                    Hủy bỏ
                                </button>
                                <button
                                    onClick={handleSubmitRename}
                                    className="px-4 py-2 bg-[#006BFF] hover:bg-[#004EBA] text-white rounded-lg text-[10.5px] font-bold shadow-sm"
                                >
                                    Lưu thay đổi
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AnimatePresence>

        </div>
    );
};

export default InMeetingRoom;
