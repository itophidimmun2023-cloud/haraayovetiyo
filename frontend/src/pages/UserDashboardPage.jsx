import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { io } from 'socket.io-client';
import {
  collection,
  deleteField,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Award,
  Bell,
  Bookmark,
  CheckCircle2,
  Edit3,
  Flag,
  HeartHandshake,
  Image as ImageIcon,
  LayoutDashboard,
  Mic,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { NEPAL_PROVINCES, getDistrictsByProvince, getLocalLevelsByDistrict } from '../data/nepalLocations.js';
import { apiUrl, getSocketBaseUrl } from '../lib/api.js';
import { MAX_UPLOAD_SIZE_BYTES, uploadAudioFile, uploadImageFile } from '../lib/uploadImage.js';
import { db } from '../lib/firebase.js';
import {
  createNotification,
  deleteReportWithSecret,
  fetchApprovedReports,
  fetchSavedReportIds,
  fetchUserClaims,
  fetchUserMatches,
  fetchUserReports,
  getTypeBadgeClasses,
  markNotificationRead,
  moveLostReportToFound,
  persistChatMessage,
  submitReportFlag,
  submitSuccessStory,
  updateClaimStatus,
  updateMatchStatus,
  updateReportFields,
} from '../lib/firestoreService.js';

export const UserDashboardPage = ({ onReportsChanged }) => {
  const { t, i18n } = useTranslation();
  const { user, profile, privateInfo, notifications, refreshProfile, getIdToken } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const activeTab = useMemo(() => {
    const p = location.pathname;
    if (p.includes('/lost-reports')) return 'lost';
    if (p.includes('/found-reports')) return 'found';
    if (p.includes('/matches')) return 'matches';
    if (p.includes('/chat')) return 'chat';
    if (p.includes('/notifications')) return 'notifications';
    if (p.includes('/claims')) return 'claims';
    if (p.includes('/saved')) return 'saved';
    if (p.includes('/settings')) return 'settings';
    return 'overview';
  }, [location.pathname]);

  const [myReports, setMyReports] = useState([]);
  const [matches, setMatches] = useState([]);
  const [claims, setClaims] = useState([]);
  const [savedReports, setSavedReports] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const [activeConvId, setActiveConvId] = useState(searchParams.get('conv') || '');
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');
  const [editingMessageId, setEditingMessageId] = useState('');
  const [editingMessageText, setEditingMessageText] = useState('');
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [typingUserId, setTypingUserId] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const socketRef = useRef(null);
  const activeConvIdRef = useRef(activeConvId);
  const chatBottomRef = useRef(null);
  const voiceRecorderRef = useRef(null);
  const voiceStreamRef = useRef(null);
  const voiceChunksRef = useRef([]);
  const voiceTooLargeRef = useRef(false);
  const voiceCancelledRef = useRef(false);
  const componentMountedRef = useRef(true);

  const [storyTitle, setStoryTitle] = useState('');
  const [storyBody, setStoryBody] = useState('');
  const [storyLocation, setStoryLocation] = useState('');
  const [storySent, setStorySent] = useState(false);

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [userProvince, setUserProvince] = useState(profile?.province || 'Bagmati Province');
  const [userDistrict, setUserDistrict] = useState(profile?.district || 'Kathmandu');
  const [phone, setPhone] = useState(privateInfo?.phone || '');
  const [alertProvince, setAlertProvince] = useState(privateInfo?.alertProvince || 'Bagmati Province');
  const [alertDistrict, setAlertDistrict] = useState(privateInfo?.alertDistrict || 'Kathmandu');
  const [alertLocalLevel, setAlertLocalLevel] = useState(privateInfo?.alertLocalLevel || '');
  const [emailNotifications, setEmailNotifications] = useState(privateInfo?.emailNotifications ?? true);
  const [hidePhonePublicly, setHidePhonePublicly] = useState(privateInfo?.hidePhonePublicly ?? true);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);

  useEffect(() => {
    componentMountedRef.current = true;
    return () => {
      componentMountedRef.current = false;
      voiceCancelledRef.current = true;
      if (voiceRecorderRef.current?.state === 'recording') {
        voiceRecorderRef.current.stop();
      }
      voiceStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      if (profile.province) setUserProvince(profile.province);
      if (profile.district) setUserDistrict(profile.district);
    }
    if (privateInfo) {
      setPhone(privateInfo.phone || '');
      if (privateInfo.alertProvince) setAlertProvince(privateInfo.alertProvince);
      if (privateInfo.alertDistrict) setAlertDistrict(privateInfo.alertDistrict);
      if (privateInfo.alertLocalLevel) setAlertLocalLevel(privateInfo.alertLocalLevel);
      setEmailNotifications(privateInfo.emailNotifications);
      setHidePhonePublicly(privateInfo.hidePhonePublicly);
    }
  }, [profile, privateInfo]);

  const loadDashboardData = async (uid) => {
    setLoading(true);
    try {
      const [reps, mList, cList, savedIds, approved] = await Promise.all([
        fetchUserReports(uid),
        fetchUserMatches(uid),
        fetchUserClaims(uid),
        fetchSavedReportIds(uid),
        fetchApprovedReports(80),
      ]);
      setMyReports(reps);
      setMatches(mList);
      setClaims(cList);
      setSavedReports(approved.filter((r) => savedIds.includes(r.id)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.uid) {
      loadDashboardData(user.uid);
    } else {
      setLoading(false);
      setConversations([]);
      setActiveConvId('');
    }
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;

    const requestedConvId = searchParams.get('conv') || '';
    const conversationsQuery = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', user.uid),
      limit(40)
    );
    const unsubscribe = onSnapshot(
      conversationsQuery,
      (snapshot) => {
        const list = snapshot.docs.map((conversationDoc) => ({
          id: conversationDoc.id,
          ...conversationDoc.data(),
        }));
        list.sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));
        setConversations(list);
        setActiveConvId((current) => {
          if (current && list.some((conversation) => conversation.id === current)) return current;
          if (requestedConvId && list.some((conversation) => conversation.id === requestedConvId)) {
            return requestedConvId;
          }
          return list[0]?.id || '';
        });
      },
      (error) => {
        console.error('Failed to subscribe to conversations:', error);
        showToast('Conversation updates are unavailable. Please check your connection.');
      }
    );

    return unsubscribe;
  }, [user?.uid, searchParams]);

  useEffect(() => {
    if (!user?.uid) return;
    let active = true;
    getIdToken().then((token) => {
      if (!active || !token) return;
      const socketBase = getSocketBaseUrl();
      const socketOptions = { path: '/socket.io', auth: { token } };
      const socket = socketBase ? io(socketBase, socketOptions) : io(socketOptions);
      socketRef.current = socket;

      socket.on('presence:update', (data) => {
        setOnlineUserIds(data.onlineUserIds || []);
      });
      socket.on('chat:typing', (data) => {
        if (data.conversationId === activeConvIdRef.current && data.userId !== user.uid) {
          setTypingUserId(data.isTyping ? data.userId : null);
        }
      });
      socket.on('notification:new', (data) => {
        if (data.title || data.preview) {
          showToast(data.title || `New message: ${data.preview}`);
        }
      });
    });

    return () => {
      active = false;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!activeConvId || !user?.uid) {
      setMessages([]);
      return;
    }
    socketRef.current?.emit('conversation:join', activeConvId);
    const messagesQuery = query(
      collection(db, 'conversations', activeConvId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsub = onSnapshot(messagesQuery, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).reverse();
      setMessages(list);
      setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }, (error) => {
      console.error('Failed to subscribe to chat messages:', error);
      showToast('Chat updates are unavailable. Please reopen the conversation.');
    });
    return unsub;
  }, [activeConvId, user?.uid]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 space-y-4">
          <h1 className="text-xl font-bold text-[#17233D]">Sign in to view your Dashboard</h1>
          <p className="text-sm text-slate-600">
            Manage your Lost & Found reports, review AI matches, verify ownership claims, and chat safely.
          </p>
          <Link
            to="/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8]"
          >
            {t('nav.login')}
          </Link>
        </div>
      </div>
    );
  }

  const lostReports = myReports.filter(
    (r) => (r.type === 'LOST' || r.type === 'MISSING_PERSON') && r.status === 'ACTIVE'
  );
  const foundReports = myReports.filter((r) => r.type === 'FOUND' || r.type === 'FOUND_PERSON');

  const handleMarkReturned = async (rep) => {
    if (rep.type === 'LOST' || rep.type === 'MISSING_PERSON') {
      const updated = await moveLostReportToFound(rep);
      setMyReports((prev) => prev.map((r) => (r.id === rep.id ? updated : r)));
      onReportsChanged?.();
      showToast('Moved to Found and removed from Lost!');
      return;
    }
    await updateReportFields(rep.id, { status: 'RETURNED' });
    setMyReports((prev) => prev.map((r) => (r.id === rep.id ? { ...r, status: 'RETURNED' } : r)));
    onReportsChanged?.();
    showToast('Marked as Returned / Reunited!');
  };

  const handleRenewExpiry = async (rep) => {
    const nextExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await updateReportFields(rep.id, { expiresAt: nextExpiry, status: 'ACTIVE' });
    setMyReports((prev) =>
      prev.map((r) => (r.id === rep.id ? { ...r, expiresAt: nextExpiry, status: 'ACTIVE' } : r))
    );
    onReportsChanged?.();
    showToast(`Report renewed through ${nextExpiry}.`);
  };

  const handleDeleteReport = async (repId) => {
    await deleteReportWithSecret(repId);
    setMyReports((prev) => prev.filter((r) => r.id !== repId));
    onReportsChanged?.();
    showToast('Report deleted.');
  };

  const activeConversation = conversations.find((c) => c.id === activeConvId) || null;
  const otherParticipantId = activeConversation?.participantIds.find((id) => id !== user.uid) || '';
  const isBlocked = (privateInfo?.blockedUserIds || []).includes(otherParticipantId);

  const handleSendChat = async (e, imageUrl, audioUrl) => {
    e?.preventDefault?.();
    if (!activeConvId || (!chatText.trim() && !imageUrl && !audioUrl) || isBlocked) return;
    const textToSend =
      chatText.trim() || (imageUrl ? '[Shared verification photo]' : audioUrl ? '[Voice message]' : '');
    setChatText('');
    socketRef.current?.emit('chat:typing', { conversationId: activeConvId, isTyping: false });

    const senderName = profile?.displayName || user.displayName || 'Community Member';
    const msgId = await persistChatMessage(activeConvId, {
      senderId: user.uid,
      senderName,
      text: textToSend,
      ...(imageUrl ? { imageUrl } : {}),
      ...(audioUrl ? { audioUrl } : {}),
    });

    socketRef.current?.emit('chat:send', {
      conversationId: activeConvId,
      recipientId: otherParticipantId,
      message: {
        id: msgId,
        senderId: user.uid,
        senderName,
        text: textToSend,
        ...(imageUrl ? { imageUrl } : {}),
        ...(audioUrl ? { audioUrl } : {}),
        createdAt: new Date().toISOString(),
      },
    });

    if (otherParticipantId) {
      void createNotification({
        userId: otherParticipantId,
        type: 'CHAT_MESSAGE',
        title: `New message from ${senderName}`,
        titleNe: `${senderName} बाट नयाँ सन्देश`,
        body: textToSend.slice(0, 120),
        bodyNe: textToSend.slice(0, 120),
        link: `/dashboard/chat?conv=${activeConvId}`,
      }).catch((error) => {
        console.error('Failed to save chat notification:', error);
        showToast('Message sent, but the recipient alert could not be saved.');
      });
    }
  };

  const handleUploadChatImage = async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || !activeConvId) return;
    setUploadingImage(true);
    try {
      const token = await getIdToken(true);
      const imageUrl = await uploadImageFile(file, token);
      await handleSendChat(null, imageUrl);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Photo upload failed. Please try again.');
    } finally {
      setUploadingImage(false);
      input.value = '';
    }
  };

  const handleToggleVoiceRecording = async () => {
    if (recordingVoice) {
      if (voiceRecorderRef.current?.state === 'recording') voiceRecorderRef.current.stop();
      return;
    }
    if (!activeConvId || isBlocked) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('Voice messages are not supported by this browser.');
      return;
    }

    const conversationId = activeConvId;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!componentMountedRef.current || activeConvIdRef.current !== conversationId) {
        stream.getTracks().forEach((track) => track.stop());
        if (componentMountedRef.current) {
          showToast('Conversation changed before recording started. Try again.');
        }
        return;
      }

      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) =>
        MediaRecorder.isTypeSupported(type)
      );
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      voiceStreamRef.current = stream;
      voiceRecorderRef.current = recorder;
      voiceChunksRef.current = [];
      voiceTooLargeRef.current = false;
      voiceCancelledRef.current = false;

      recorder.ondataavailable = (event) => {
        if (!event.data.size) return;
        voiceChunksRef.current.push(event.data);
        const totalSize = voiceChunksRef.current.reduce((total, chunk) => total + chunk.size, 0);
        if (totalSize > MAX_UPLOAD_SIZE_BYTES) {
          voiceTooLargeRef.current = true;
          if (recorder.state === 'recording') recorder.stop();
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        voiceStreamRef.current = null;
        voiceRecorderRef.current = null;
        if (voiceCancelledRef.current) return;
        setRecordingVoice(false);

        if (voiceTooLargeRef.current) {
          showToast('Voice message exceeds the 5MB limit. Record a shorter message.');
          return;
        }
        if (activeConvIdRef.current !== conversationId) {
          showToast('Voice message was not sent because the conversation changed.');
          return;
        }

        const blob = new Blob(voiceChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (!blob.size) return;
        const audioType = blob.type.split(';')[0] || 'audio/webm';
        const extension = audioType === 'audio/mp4' ? 'm4a' : audioType === 'audio/ogg' ? 'ogg' : 'webm';
        const file = new File([blob], `voice-message-${Date.now()}.${extension}`, { type: audioType });
        setUploadingImage(true);
        try {
          const token = await getIdToken(true);
          const audioUrl = await uploadAudioFile(file, token);
          if (!componentMountedRef.current) return;
          await handleSendChat(null, undefined, audioUrl);
        } catch (error) {
          if (componentMountedRef.current) {
            showToast(error instanceof Error ? error.message : 'Voice message upload failed.');
          }
        } finally {
          if (componentMountedRef.current) setUploadingImage(false);
        }
      };

      recorder.onerror = () => {
        voiceCancelledRef.current = true;
        stream.getTracks().forEach((track) => track.stop());
        voiceStreamRef.current = null;
        voiceRecorderRef.current = null;
        if (componentMountedRef.current) {
          setRecordingVoice(false);
          showToast('Voice recording failed. Check microphone permissions and try again.');
        }
      };

      recorder.start(1000);
      setRecordingVoice(true);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      if (componentMountedRef.current) {
        showToast(
          error instanceof Error && error.name === 'NotAllowedError'
            ? 'Microphone access was denied. Allow microphone access to record a voice message.'
            : 'Unable to start voice recording. Check microphone permissions and try again.'
        );
      }
    }
  };

  const handleEditChatMessage = async (message) => {
    const text = editingMessageText.trim();
    if (!text || text === message.text) {
      setEditingMessageId('');
      setEditingMessageText('');
      return;
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'conversations', activeConvId, 'messages', message.id), {
      text,
      editedAt: serverTimestamp(),
    });
    if (activeConversation?.lastMessage === message.text.slice(0, 400)) {
      batch.update(doc(db, 'conversations', activeConvId), {
        lastMessage: text.slice(0, 400),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      setEditingMessageId('');
      setEditingMessageText('');
      showToast('Message updated.');
    } catch (error) {
      console.error('Failed to edit chat message:', error);
      showToast('Message could not be edited. Please try again.');
    }
  };

  const handleDeleteChatMessage = async (message) => {
    if (!window.confirm('Delete this message and its attachments for everyone in this chat?')) return;
    const batch = writeBatch(db);
    const changes = {
      text: 'Message deleted',
      isDeleted: true,
      editedAt: serverTimestamp(),
    };
    if (message.imageUrl) changes.imageUrl = deleteField();
    if (message.audioUrl) changes.audioUrl = deleteField();
    batch.update(doc(db, 'conversations', activeConvId, 'messages', message.id), changes);
    if (activeConversation?.lastMessage === message.text.slice(0, 400)) {
      batch.update(doc(db, 'conversations', activeConvId), {
        lastMessage: 'Message deleted',
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      showToast('Message and attachments removed from the chat.');
    } catch (error) {
      console.error('Failed to delete chat message:', error);
      showToast('Message could not be deleted. Please try again.');
    }
  };

  const handleRemoveChatAttachment = async (message, field) => {
    if (!['imageUrl', 'audioUrl'].includes(field) || !message[field]) return;
    const isImage = field === 'imageUrl';
    const placeholder = isImage ? '[Shared verification photo]' : '[Voice message]';
    const replacementText = message.text === placeholder ? (isImage ? 'Photo removed' : 'Voice message removed') : message.text;
    const batch = writeBatch(db);
    const changes = { [field]: deleteField() };
    if (replacementText !== message.text) {
      changes.text = replacementText;
      changes.editedAt = serverTimestamp();
    }
    batch.update(doc(db, 'conversations', activeConvId, 'messages', message.id), changes);
    if (
      replacementText !== message.text &&
      activeConversation?.lastMessage === message.text.slice(0, 400)
    ) {
      batch.update(doc(db, 'conversations', activeConvId), {
        lastMessage: replacementText.slice(0, 400),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      showToast(isImage ? 'Photo removed from the chat.' : 'Voice message removed from the chat.');
    } catch (error) {
      console.error('Failed to remove chat attachment:', error);
      showToast('Attachment could not be removed. Please try again.');
    }
  };

  const handleToggleBlockUser = async () => {
    if (!otherParticipantId) return;
    const currentBlocked = privateInfo?.blockedUserIds || [];
    const next = isBlocked
      ? currentBlocked.filter((id) => id !== otherParticipantId)
      : [...currentBlocked, otherParticipantId];
    await setDoc(
      doc(db, 'userPrivate', user.uid),
      {
        uid: user.uid,
        hidePhonePublicly: privateInfo?.hidePhonePublicly ?? true,
        emailNotifications: privateInfo?.emailNotifications ?? true,
        blockedUserIds: next,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await refreshProfile();
    showToast(isBlocked ? 'User unblocked.' : 'User blocked from messaging you.');
  };

  const handleClaimAction = async (claim, nextStatus) => {
    await updateClaimStatus(claim.id, { status: nextStatus });
    if (nextStatus === 'REUNITED' || nextStatus === 'APPROVED') {
      if (nextStatus === 'REUNITED') {
        await updateReportFields(claim.reportId, { status: 'RETURNED' }).catch(() => undefined);
        onReportsChanged?.();
      }
      const targetUser = claim.claimantId === user.uid ? claim.reportOwnerId : claim.claimantId;
      await createNotification({
        userId: targetUser,
        type: nextStatus === 'REUNITED' ? 'ITEM_RETURNED' : 'CLAIM_REQUEST',
        title: nextStatus === 'REUNITED' ? 'Item Marked as Reunited!' : 'Ownership Claim Approved',
        body: `Claim for "${claim.reportTitle || claim.reportId}" updated to ${nextStatus}.`,
        link: '/dashboard/claims',
      }).catch(() => undefined);
    }
    setClaims((prev) => prev.map((c) => (c.id === claim.id ? { ...c, status: nextStatus } : c)));
    showToast(`Claim updated to ${nextStatus}.`);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    await updateDoc(doc(db, 'userProfiles', user.uid), {
      displayName: displayName.trim() || 'Community Member',
      province: userProvince,
      district: userDistrict,
      updatedAt: serverTimestamp(),
    });
    await setDoc(
      doc(db, 'userPrivate', user.uid),
      {
        uid: user.uid,
        email: user.email || '',
        phone: phone.trim(),
        hidePhonePublicly,
        alertProvince,
        alertDistrict,
        alertLocalLevel,
        emailNotifications,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await refreshProfile();
    showToast('Profile and Nepal nearby alert preferences saved.');
  };

  const navItems = [
    { to: '/dashboard', key: 'overview', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/dashboard/lost-reports', key: 'lost', label: `My Lost (${lostReports.length})`, icon: ShieldAlert },
    { to: '/dashboard/found-reports', key: 'found', label: `My Found (${foundReports.length})`, icon: CheckCircle2 },
    { to: '/dashboard/matches', key: 'matches', label: `AI Matches (${matches.length})`, icon: Sparkles },
    { to: '/dashboard/chat', key: 'chat', label: `Messages (${conversations.length})`, icon: MessageSquare },
    { to: '/dashboard/claims', key: 'claims', label: `Claims (${claims.length})`, icon: HeartHandshake },
    { to: '/dashboard/notifications', key: 'notifications', label: `Alerts (${notifications.filter((n) => !n.read).length})`, icon: Bell },
    { to: '/dashboard/saved', key: 'saved', label: `Saved (${savedReports.length})`, icon: Bookmark },
    { to: '/dashboard/settings', key: 'settings', label: 'Profile & Alerts', icon: Settings },
  ];

  const renderReportRow = (rep) => (
    <div
      key={rep.id}
      className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3 min-w-0">
        {rep.images?.[0] && (
          <img
            src={rep.images[0]}
            alt={rep.title}
            className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
            referrerPolicy="no-referrer"
          />
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`px-2 py-0.5 rounded font-semibold ${getTypeBadgeClasses(rep.type)}`}>
              {rep.type}
            </span>
            <span className="font-mono text-slate-400">{rep.reportCode}</span>
            <span className="text-slate-500">· {rep.status}</span>
            <span className="text-slate-400">· {rep.moderationStatus}</span>
          </div>
          <Link to={`/reports/${rep.id}`} className="block font-semibold text-sm text-[#17233D] hover:text-[#2457C5] mt-1 truncate">
            {rep.title}
          </Link>
          <p className="text-xs text-slate-500">
            {rep.district}, {rep.province} · {rep.eventDate}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => navigate(`/report/edit/${rep.id}`)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-[#17233D] hover:bg-slate-50"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Edit</span>
        </button>
        {rep.status !== 'RETURNED' && (
          <button
            type="button"
            onClick={() => handleMarkReturned(rep)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#13A89E]/15 text-[#0F766E] text-xs font-semibold hover:bg-[#13A89E]/25"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {rep.type === 'LOST' || rep.type === 'MISSING_PERSON' ? 'Mark Found' : 'Mark Returned'}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={() => handleRenewExpiry(rep)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Renew</span>
        </button>
        <button
          type="button"
          onClick={() => handleDeleteReport(rep.id)}
          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
          aria-label="Delete report"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#17233D]">
            {i18n.language === 'ne' ? 'तपाईंको ड्यासबोर्ड' : 'Community Dashboard'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {profile?.displayName || user.displayName || user.email} · Trust Score:{' '}
            <span className="font-semibold text-[#13A89E] tabular-nums">{profile?.trustScore ?? 20}</span>
          </p>
        </div>
        <Link
          to="/report/new"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8]"
        >
          <Plus className="w-4 h-4" />
          <span>{t('nav.createReport')}</span>
        </Link>
      </div>

      {toast && (
        <div className="mb-5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/30 px-4 py-3 text-sm text-[#0F766E] font-medium">
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3">
          <nav className="bg-white rounded-2xl border border-slate-200 p-2 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isActive ? 'bg-[#2457C5] text-white' : 'text-slate-600 hover:bg-slate-50 hover:text-[#17233D]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <main className="lg:col-span-9 space-y-6">
          {loading ? (
            <div className="h-64 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ) : activeTab === 'overview' ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'My Reports', value: myReports.length, color: 'text-[#2457C5]' },
                  { label: 'AI Matches', value: matches.length, color: 'text-[#13A89E]' },
                  { label: 'Active Claims', value: claims.length, color: 'text-[#FFB454]' },
                  { label: 'Reunited Items', value: myReports.filter((r) => r.status === 'RETURNED').length, color: 'text-[#0F766E]' },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white rounded-2xl border border-slate-200 p-5">
                    <div className={`text-2xl font-bold tabular-nums ${stat.color}`}>{stat.value}</div>
                    <div className="text-xs text-slate-500 mt-1">{stat.label}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#17233D]">Recent Reports</h2>
                  <Link to="/find-ai-match" className="text-xs font-semibold text-[#2457C5] hover:underline">
                    Scan AI Matches →
                  </Link>
                </div>
                {myReports.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                    You have not posted any Lost or Found reports yet.
                  </div>
                ) : (
                  <div className="space-y-3">{myReports.slice(0, 5).map(renderReportRow)}</div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#13A89E]" />
                  <h3 className="text-base font-bold text-[#17233D]">Share a Reunion Story</h3>
                </div>
                {storySent ? (
                  <p className="text-sm text-[#0F766E]">
                    Thank you! Your reunion story has been submitted for moderator approval.
                  </p>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await submitSuccessStory({
                        authorId: user.uid,
                        authorName: profile?.displayName || user.displayName || 'Community Member',
                        title: storyTitle.trim(),
                        story: storyBody.trim(),
                        location: storyLocation.trim() || `${userDistrict}, ${userProvince}`,
                        consentGiven: true,
                      });
                      setStoryTitle('');
                      setStoryBody('');
                      setStorySent(true);
                    }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    <input
                      type="text"
                      required
                      value={storyTitle}
                      onChange={(e) => setStoryTitle(e.target.value)}
                      placeholder="Story headline e.g. Found wallet returned in Pokhara"
                      className="px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                    />
                    <input
                      type="text"
                      value={storyLocation}
                      onChange={(e) => setStoryLocation(e.target.value)}
                      placeholder="Location (e.g. Pokhara, Kaski)"
                      className="px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                    />
                    <textarea
                      required
                      rows={3}
                      value={storyBody}
                      onChange={(e) => setStoryBody(e.target.value)}
                      placeholder="Tell the community how you reconnected safely..."
                      className="sm:col-span-2 px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                    />
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-[#13A89E] text-white text-xs font-semibold hover:bg-[#0f8c83]"
                      >
                        Submit Reunion Story
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </>
          ) : activeTab === 'lost' ? (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#17233D]">My Lost & Missing Reports</h2>
              {lostReports.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  No Lost reports posted yet.
                </div>
              ) : (
                lostReports.map(renderReportRow)
              )}
            </div>
          ) : activeTab === 'found' ? (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#17233D]">My Found Reports</h2>
              {foundReports.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  No Found reports posted yet.
                </div>
              ) : (
                foundReports.map(renderReportRow)
              )}
            </div>
          ) : activeTab === 'matches' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#17233D]">AI Match Suggestions</h2>
                <Link to="/find-ai-match" className="text-xs font-semibold text-[#2457C5] hover:underline">
                  Run New AI Scan →
                </Link>
              </div>
              {matches.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  No saved AI matches yet. Visit Find AI Match to scan active reports.
                </div>
              ) : (
                matches.map((m) => (
                  <div key={m.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#2457C5] tabular-nums">
                        {m.score}% Match · {m.matchLevel}
                      </span>
                      <span className="text-xs text-slate-500">{m.status}</span>
                    </div>
                    <p className="text-sm text-slate-600">
                      {i18n.language === 'ne' ? m.explanationNe || m.explanation : m.explanation}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await updateMatchStatus(m.id, 'CONFIRMED');
                          setMatches((prev) => prev.map((x) => (x.id === m.id ? { ...x, status: 'CONFIRMED' } : x)));
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#13A89E] text-white text-xs font-semibold"
                      >
                        Confirm Match
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateMatchStatus(m.id, 'REJECTED');
                          setMatches((prev) => prev.map((x) => (x.id === m.id ? { ...x, status: 'REJECTED' } : x)));
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600"
                      >
                        Not a Match
                      </button>
                      <Link to={`/reports/${m.lostReportId}`} className="text-xs font-semibold text-[#2457C5] ml-auto">
                        View Lost
                      </Link>
                      <Link to={`/reports/${m.foundReportId}`} className="text-xs font-semibold text-[#2457C5]">
                        View Found
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : activeTab === 'chat' ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[500px]">
              <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 divide-y divide-slate-100">
                <div className="p-4 font-bold text-sm text-[#17233D] bg-[#F7F9FC]">Conversations</div>
                {conversations.length === 0 ? (
                  <div className="p-5 text-xs text-slate-500">
                    No active chats yet. Click &ldquo;Message Safely&rdquo; on any report to begin.
                  </div>
                ) : (
                  conversations.map((conv) => {
                    const otherId = conv.participantIds.find((p) => p !== user.uid) || '';
                    const otherName = conv.participantNames?.[otherId] || 'Community Member';
                    const isOnline = onlineUserIds.includes(otherId);
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => setActiveConvId(conv.id)}
                        className={`w-full text-left p-4 hover:bg-slate-50 transition-colors ${
                          activeConvId === conv.id ? 'bg-[#2457C5]/5' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-[#17233D] truncate">{otherName}</span>
                          {isOnline && (
                            <span className="text-[11px] font-medium text-[#0F766E]">Online</span>
                          )}
                        </div>
                        <p className="text-xs text-[#2457C5] truncate mt-0.5">{conv.reportTitle}</p>
                        <p className="text-xs text-slate-500 truncate mt-1">{conv.lastMessage || 'No messages yet'}</p>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="md:col-span-8 flex flex-col">
                {activeConversation ? (
                  <>
                    <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#F7F9FC]">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#17233D] truncate">
                          {activeConversation.participantNames?.[otherParticipantId] || 'Community Member'}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {activeConversation.reportTitle}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleToggleBlockUser}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-white"
                        >
                          {isBlocked ? 'Unblock' : 'Block'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await submitReportFlag({
                              reporterId: user.uid,
                              targetType: 'USER',
                              targetId: otherParticipantId || activeConversation.id,
                              reason: 'Chat safety concern',
                            });
                            showToast('Conversation flagged for safety moderation.');
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600"
                          title="Report User"
                        >
                          <Flag className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px] bg-white">
                      <div className="text-[11px] text-center text-slate-400 pb-2">
                        Keep phone numbers private until ownership is verified. Meet at a safe public place.
                      </div>
                      {messages.map((msg) => {
                        const mine = msg.senderId === user.uid;
                        const messageText =
                          (msg.imageUrl && msg.text === '[Shared verification photo]') ||
                          (msg.audioUrl && msg.text === '[Voice message]')
                            ? ''
                            : msg.text;
                        return (
                          <div key={msg.id} className={`chat-message-enter flex ${mine ? 'justify-end' : 'justify-start'}`}>
                            <div
                              className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm ${
                                mine ? 'bg-[#2457C5] text-white' : 'bg-[#F7F9FC] border border-slate-200 text-[#17233D]'
                              }`}
                            >
                              {msg.isDeleted ? (
                                <p className="italic opacity-75">Message deleted</p>
                              ) : (
                                <>
                                  {msg.imageUrl && (
                                    <div className="relative mb-2">
                                      <img
                                        src={msg.imageUrl}
                                        alt="Chat attachment"
                                        className="rounded-lg max-h-48 object-cover"
                                        referrerPolicy="no-referrer"
                                      />
                                      {mine && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveChatAttachment(msg, 'imageUrl')}
                                          className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                                          aria-label="Remove photo from message"
                                          title="Remove photo"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  )}
                                  {msg.audioUrl && (
                                    <div className="mb-2 flex items-center gap-2">
                                      <audio controls preload="none" src={msg.audioUrl} className="max-w-full" />
                                      {mine && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveChatAttachment(msg, 'audioUrl')}
                                          className="rounded-full bg-black/10 p-1 hover:bg-black/20"
                                          aria-label="Remove voice message"
                                          title="Remove voice message"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  )}
                                  {editingMessageId === msg.id ? (
                                    <div className="space-y-2">
                                      <textarea
                                        value={editingMessageText}
                                        onChange={(event) => setEditingMessageText(event.target.value)}
                                        maxLength={2000}
                                        rows={2}
                                        autoFocus
                                        className="w-full rounded-lg border border-white/30 bg-white/10 px-2 py-1.5 text-sm text-inherit placeholder:text-white/60 focus:outline-none"
                                        aria-label="Edit message"
                                      />
                                      <div className="flex justify-end gap-2">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingMessageId('');
                                            setEditingMessageText('');
                                          }}
                                          className="rounded-md px-2 py-1 text-xs hover:bg-white/10"
                                        >
                                          Cancel
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleEditChatMessage(msg)}
                                          disabled={!editingMessageText.trim()}
                                          className="rounded-md bg-white/20 px-2 py-1 text-xs font-semibold hover:bg-white/30 disabled:opacity-50"
                                        >
                                          Save
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    messageText && <p className="whitespace-pre-wrap break-words">{messageText}</p>
                                  )}
                                  {msg.editedAt && !msg.isDeleted && (
                                    <span className="mt-1 block text-[10px] opacity-70">Edited</span>
                                  )}
                                  {mine && editingMessageId !== msg.id && (
                                    <div className="mt-1 flex justify-end gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMessageId(msg.id);
                                          setEditingMessageText(msg.text || '');
                                        }}
                                        className="rounded-md p-1 opacity-70 hover:bg-white/15 hover:opacity-100"
                                        aria-label="Edit message"
                                        title="Edit message"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteChatMessage(msg)}
                                        className="rounded-md p-1 opacity-70 hover:bg-white/15 hover:opacity-100"
                                        aria-label="Delete message"
                                        title="Delete message"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {typingUserId && (
                        <div className="text-xs text-slate-400 italic">Typing...</div>
                      )}
                      <div ref={chatBottomRef} />
                    </div>

                    <form onSubmit={(e) => handleSendChat(e)} className="p-3 border-t border-slate-200 flex items-center gap-2">
                      <label
                        title="Attach photo (up to 5 MB)"
                        className={`p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0 ${
                          uploadingImage || isBlocked ? 'opacity-50 pointer-events-none' : ''
                        }`}
                      >
                        <ImageIcon className="w-4 h-4" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingImage || isBlocked}
                          onChange={handleUploadChatImage}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={handleToggleVoiceRecording}
                        disabled={uploadingImage || isBlocked}
                        className={`p-2 rounded-lg border text-slate-600 hover:bg-slate-50 shrink-0 disabled:opacity-50 ${
                          recordingVoice ? 'border-red-300 bg-red-50 text-red-600 animate-pulse' : 'border-slate-200'
                        }`}
                        aria-label={recordingVoice ? 'Stop voice recording' : 'Record voice message'}
                        title={recordingVoice ? 'Stop recording' : 'Record voice message'}
                      >
                        {recordingVoice ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </button>
                      <input
                        type="text"
                        disabled={isBlocked || uploadingImage}
                        value={chatText}
                        onChange={(e) => {
                          setChatText(e.target.value);
                          socketRef.current?.emit('chat:typing', {
                            conversationId: activeConvId,
                            isTyping: e.target.value.length > 0,
                          });
                        }}
                        placeholder={
                          isBlocked
                            ? 'User is blocked'
                            : recordingVoice
                            ? 'Recording voice message...'
                            : uploadingImage
                            ? 'Uploading attachment...'
                            : 'Type a secure message...'
                        }
                        className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
                      />
                      <button
                        type="submit"
                        disabled={isBlocked || uploadingImage || !chatText.trim()}
                        className="px-4 py-2 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8] disabled:opacity-50"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
                    Select a conversation to view messages.
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'claims' ? (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#17233D]">Ownership Verification Claims</h2>
              {claims.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  No ownership claims submitted or received yet.
                </div>
              ) : (
                claims.map((claim) => {
                  const amOwner = claim.reportOwnerId === user.uid;
                  return (
                    <div key={claim.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-semibold text-[#2457C5]">
                            {amOwner ? `Incoming Claim from ${claim.claimantName}` : 'Your Submitted Claim'}
                          </span>
                          <h3 className="font-bold text-sm text-[#17233D] mt-0.5">
                            {claim.reportTitle || claim.reportId}
                          </h3>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-[#17233D]">
                          {claim.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">{claim.evidenceText}</p>
                      {(claim.maskedSerial || claim.verificationAnswer) && (
                        <div className="p-3 rounded-lg bg-[#F7F9FC] text-xs text-slate-600 space-y-1">
                          {claim.maskedSerial && <div>Masked Serial / Doc: {claim.maskedSerial}</div>}
                          {claim.verificationAnswer && <div>Secret Answer: {claim.verificationAnswer}</div>}
                        </div>
                      )}
                      {amOwner && claim.status !== 'REUNITED' && (
                        <div className="flex flex-wrap gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => handleClaimAction(claim, 'PROOF_REQUESTED')}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium"
                          >
                            Request More Proof
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClaimAction(claim, 'APPROVED')}
                            className="px-3 py-1.5 rounded-lg bg-[#2457C5] text-white text-xs font-semibold"
                          >
                            Approve Claim
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClaimAction(claim, 'REUNITED')}
                            className="px-3 py-1.5 rounded-lg bg-[#13A89E] text-white text-xs font-semibold"
                          >
                            Confirm Reunion & Close
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClaimAction(claim, 'REJECTED')}
                            className="px-3 py-1.5 rounded-lg text-red-600 text-xs hover:bg-red-50"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {!amOwner && claim.status === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => handleClaimAction(claim, 'REUNITED')}
                          className="px-3.5 py-1.5 rounded-lg bg-[#13A89E] text-white text-xs font-semibold"
                        >
                          Confirm I Received My Item
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : activeTab === 'notifications' ? (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#17233D]">Notifications & Nearby Alerts</h2>
              {notifications.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  You’re all caught up.
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-4 flex items-start justify-between gap-4 ${
                      n.read ? 'bg-white border-slate-200' : 'bg-[#2457C5]/5 border-[#2457C5]/20'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-sm text-[#17233D]">
                        {i18n.language === 'ne' ? n.titleNe || n.title : n.title}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {i18n.language === 'ne' ? n.bodyNe || n.body : n.body}
                      </p>
                      {n.link && (
                        <Link to={n.link} className="inline-block mt-2 text-xs font-semibold text-[#2457C5] hover:underline">
                          Open →
                        </Link>
                      )}
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="text-xs font-medium text-slate-500 hover:text-[#17233D] shrink-0"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : activeTab === 'saved' ? (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#17233D]">Saved Reports</h2>
              {savedReports.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  No saved reports yet. Bookmark any report to monitor updates here.
                </div>
              ) : (
                savedReports.map(renderReportRow)
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <h2 className="text-lg font-bold text-[#17233D]">Profile & Nearby District Alert Preferences</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Private Phone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+977 98XXXXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Home Province</label>
                  <select
                    value={userProvince}
                    onChange={(e) => {
                      setUserProvince(e.target.value);
                      setUserDistrict('');
                    }}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    {NEPAL_PROVINCES.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Home District</label>
                  <select
                    value={userDistrict}
                    onChange={(e) => setUserDistrict(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    <option value="">Select District</option>
                    {getDistrictsByProvince(userProvince).map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-sm font-bold text-[#17233D]">Nearby Lost & Found Alerts</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={alertProvince}
                    onChange={(e) => {
                      setAlertProvince(e.target.value);
                      setAlertDistrict('');
                      setAlertLocalLevel('');
                    }}
                    className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    {NEPAL_PROVINCES.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={alertDistrict}
                    onChange={(e) => {
                      setAlertDistrict(e.target.value);
                      setAlertLocalLevel('');
                    }}
                    className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    <option value="">Select Alert District</option>
                    {getDistrictsByProvince(alertProvince).map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={alertLocalLevel}
                    onChange={(e) => setAlertLocalLevel(e.target.value)}
                    className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    <option value="">All Municipalities / Gaupalikas</option>
                    {getLocalLevelsByDistrict(alertProvince, alertDistrict).map((ll) => (
                      <option key={`${ll.name}-${ll.type}`} value={`${ll.name} ${ll.type}`}>
                        {ll.name} {ll.type}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={hidePhonePublicly}
                    onChange={(e) => setHidePhonePublicly(e.target.checked)}
                  />
                  <span>Always keep my phone number hidden from public listings</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={emailNotifications}
                    onChange={(e) => setEmailNotifications(e.target.checked)}
                  />
                  <span>Receive email and real-time match notifications</span>
                </label>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8]"
              >
                {t('common.saveChanges')}
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
};
