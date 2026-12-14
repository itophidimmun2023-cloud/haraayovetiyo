import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_CATEGORIES } from '../data/categoriesAndContent.js';
import { OperationType, db, handleFirestoreError } from './firebase.js';

function isPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function stripUndefined(obj) {
  if (!isPlainObject(obj)) return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (isPlainObject(v)) {
      out[k] = stripUndefined(v);
    } else if (Array.isArray(v)) {
      out[k] = v.filter((item) => item !== undefined);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function getReadableErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied while saving. Please make sure you are signed in with a verified email and all required fields are valid.';
      }
      return parsed.error;
    }
  } catch {
    // Not a JSON-wrapped Firestore error
  }
  return raw || fallback;
}

function makeId(prefix = 'doc') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function generateReportCode() {
  const num = Math.floor(10000 + Math.random() * 89999);
  return `HV-${new Date().getFullYear()}-${num}`;
}

export async function fetchApprovedReports(maxCount = 80) {
  const path = 'reports';
  try {
    const q = query(
      collection(db, path),
      where('moderationStatus', '==', 'APPROVED'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    }));
    items.sort((a, b) => {
      const tA = a.createdAt?.seconds || 0;
      const tB = b.createdAt?.seconds || 0;
      return tB - tA;
    });
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchUserReports(uid) {
  const path = 'reports';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(60));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    }));
    items.sort((a, b) => {
      const tA = a.createdAt?.seconds || 0;
      const tB = b.createdAt?.seconds || 0;
      return tB - tA;
    });
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAllReportsAdmin(maxCount = 120) {
  const path = 'reports';
  try {
    const q = query(collection(db, path), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchReportById(reportId) {
  const path = `reports/${reportId}`;
  try {
    const snap = await getDoc(doc(db, 'reports', reportId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchReportSecret(reportId) {
  try {
    const snap = await getDoc(doc(db, 'reportSecrets', reportId));
    if (!snap.exists()) return null;
    return snap.data();
  } catch {
    return null;
  }
}

export async function createReportWithSecret(reportInput, secretInput) {
  const reportId = makeId('rep');
  const reportCode = generateReportCode();
  const batch = writeBatch(db);

  const cleanReport = stripUndefined(reportInput);
  const cleanSecret = stripUndefined(secretInput);

  const reportPayload = {
    ...cleanReport,
    reportCode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const secretPayload = {
    ...cleanSecret,
    reportId,
    ownerId: cleanReport.ownerId,
    updatedAt: serverTimestamp(),
  };

  batch.set(doc(db, 'reports', reportId), reportPayload);
  batch.set(doc(db, 'reportSecrets', reportId), secretPayload);

  try {
    await batch.commit();
    return {
      id: reportId,
      ...cleanReport,
      reportCode,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reports/${reportId}`);
  }
}

export async function updateReportFields(reportId, updates) {
  const path = `reports/${reportId}`;
  try {
    const cleanUpdates = stripUndefined(updates);
    await updateDoc(doc(db, 'reports', reportId), {
      ...cleanUpdates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function moveLostReportToFound(lostReport, extraUpdates = {}) {
  const path = `reports/${lostReport.id}`;
  const nextType = lostReport.type === 'MISSING_PERSON' ? 'FOUND_PERSON' : 'FOUND';
  try {
    const cleanExtra = stripUndefined(extraUpdates);
    const updates = {
      ...cleanExtra,
      type: nextType,
      status: cleanExtra.status || 'RETURNED',
      rewardType: 'NONE',
      rewardAmount: 0,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'reports', lostReport.id), updates);
    return {
      ...lostReport,
      ...cleanExtra,
      type: nextType,
      status: cleanExtra.status || 'RETURNED',
      rewardType: 'NONE',
      rewardAmount: 0,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createFoundReportAndResolveLost(foundInput, secretInput, lostReport) {
  const cleanFound = stripUndefined(foundInput);
  const cleanSecret = stripUndefined(secretInput);
  const nextLostType = lostReport.type === 'MISSING_PERSON' ? 'FOUND_PERSON' : 'FOUND';

  // Same owner resolving their own Lost report directly via the Found wizard
  if (lostReport.ownerId === cleanFound.ownerId) {
    const { ownerId: _o, status: _s, moderationStatus: _m, ...mutableFields } = cleanFound;
    const reportUpdates = {
      ...mutableFields,
      type: nextLostType,
      status: 'RETURNED',
      rewardType: 'NONE',
      rewardAmount: 0,
    };
    await updateReportWithSecret(
      lostReport.id,
      lostReport.ownerId,
      reportUpdates,
      cleanSecret,
      !cleanFound.travelInfo
    );
    return {
      ...lostReport,
      ...reportUpdates,
      id: lostReport.id,
      movedFromLost: true,
      movedLostReportId: lostReport.id,
    };
  }

  // Different user (community finder) creating a Found report linked to an active Lost report
  const foundId = makeId('rep');
  const reportCode = generateReportCode();
  const batch = writeBatch(db);

  const foundPayload = {
    ...cleanFound,
    reportCode,
    status: 'MATCHED',
    linkedReportId: lostReport.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const secretPayload = {
    ...cleanSecret,
    reportId: foundId,
    ownerId: cleanFound.ownerId,
    updatedAt: serverTimestamp(),
  };

  batch.set(doc(db, 'reports', foundId), foundPayload);
  batch.set(doc(db, 'reportSecrets', foundId), secretPayload);
  batch.update(doc(db, 'reports', lostReport.id), {
    type: nextLostType,
    status: 'MATCHED',
    linkedReportId: foundId,
    rewardType: 'NONE',
    rewardAmount: 0,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    if (lostReport.ownerId && lostReport.ownerId !== cleanFound.ownerId) {
      await createNotification({
        userId: lostReport.ownerId,
        type: 'AI_MATCH',
        title: `Your lost report (${lostReport.reportCode || lostReport.title}) was reported Found!`.slice(0, 160),
        titleNe: `तपाईंको हराएको रिपोर्ट (${lostReport.reportCode || ''}) भेटियो भनी दर्ता भएको छ!`.slice(0, 200),
        body: `A community member filed Found report "${cleanFound.title}". Your lost listing has been moved to Found.`.slice(0, 500),
        bodyNe: `"${cleanFound.title}" भेटिएको रिपोर्ट दर्ता भएसँगै तपाईंको हराएको रिपोर्ट भेटिएको सूचीमा सारिएको छ।`.slice(0, 600),
        link: `/reports/${foundId}`,
      }).catch(() => undefined);
    }
    return {
      id: foundId,
      ...cleanFound,
      reportCode,
      status: 'MATCHED',
      linkedReportId: lostReport.id,
      movedFromLost: true,
      movedLostReportId: lostReport.id,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reports/${foundId}`);
  }
}

export async function linkAndMoveMatchedLostReport(foundReport, lostReport) {
  if (!foundReport?.id || !lostReport?.id || foundReport.id === lostReport.id) return false;
  if (lostReport.type !== 'LOST' && lostReport.type !== 'MISSING_PERSON') return false;
  if (lostReport.status !== 'ACTIVE') return false;

  const nextLostType = lostReport.type === 'MISSING_PERSON' ? 'FOUND_PERSON' : 'FOUND';
  const sameOwner = lostReport.ownerId === foundReport.ownerId;
  const batch = writeBatch(db);

  batch.update(doc(db, 'reports', foundReport.id), {
    linkedReportId: lostReport.id,
    status: sameOwner ? 'ACTIVE' : 'MATCHED',
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'reports', lostReport.id), {
    type: nextLostType,
    status: sameOwner ? 'RETURNED' : 'MATCHED',
    linkedReportId: foundReport.id,
    rewardType: 'NONE',
    rewardAmount: 0,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    if (!sameOwner && lostReport.ownerId) {
      await createNotification({
        userId: lostReport.ownerId,
        type: 'AI_MATCH',
        title: `Possible Match Found: ${lostReport.title}`.slice(0, 160),
        titleNe: `हराएको सामग्री भेटिएको सम्भावना: ${lostReport.title}`.slice(0, 200),
        body: `Found report "${foundReport.title}" matched your lost post. Your lost listing has been moved to Found.`.slice(0, 500),
        bodyNe: `"${foundReport.title}" सँग मिल्दोजुल्दो भेटिएकाले तपाईंको हराएको रिपोर्ट भेटिएको सूचीमा सारिएको छ।`.slice(0, 600),
        link: `/reports/${foundReport.id}`,
      }).catch(() => undefined);
    }
    return true;
  } catch {
    return false;
  }
}

export async function updateReportWithSecret(reportId, ownerId, reportUpdates, secretUpdates, clearTravelInfo = false) {
  const path = `reports/${reportId}`;
  try {
    const cleanReportUpdates = stripUndefined(reportUpdates);
    if (clearTravelInfo) {
      cleanReportUpdates.travelInfo = deleteField();
    }

    const secretRef = doc(db, 'reportSecrets', reportId);
    const existingSecret = await getDoc(secretRef).catch(() => null);
    const batch = writeBatch(db);

    batch.update(doc(db, 'reports', reportId), {
      ...cleanReportUpdates,
      updatedAt: serverTimestamp(),
    });

    if (secretUpdates) {
      const cleanSecret = stripUndefined(secretUpdates);
      if (existingSecret?.exists()) {
        batch.update(secretRef, {
          ...cleanSecret,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(secretRef, {
          ...cleanSecret,
          reportId,
          ownerId,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteReportWithSecret(reportId) {
  const path = `reports/${reportId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'reportSecrets', reportId));
    batch.delete(doc(db, 'reports', reportId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveAIMatchResult(match) {
  const matchId = `m_${match.lostReportId}_${match.foundReportId}`.slice(0, 120);
  const path = `aiMatches/${matchId}`;
  try {
    const existing = await getDoc(doc(db, 'aiMatches', matchId)).catch(() => null);
    if (existing?.exists()) {
      return matchId;
    }
    await setDoc(doc(db, 'aiMatches', matchId), {
      ...stripUndefined(match),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return matchId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchUserMatches(uid) {
  const path = 'aiMatches';
  try {
    const [lostSnap, foundSnap] = await Promise.all([
      getDocs(query(collection(db, path), where('lostOwnerId', '==', uid), limit(30))),
      getDocs(query(collection(db, path), where('foundOwnerId', '==', uid), limit(30))),
    ]);
    const map = new Map();
    for (const d of [...lostSnap.docs, ...foundSnap.docs]) {
      map.set(d.id, { id: d.id, ...d.data() });
    }
    return Array.from(map.values()).sort((a, b) => b.score - a.score);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAllMatchesAdmin() {
  const path = 'aiMatches';
  try {
    const snap = await getDocs(query(collection(db, path), limit(80)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateMatchStatus(matchId, status) {
  const path = `aiMatches/${matchId}`;
  try {
    await updateDoc(doc(db, 'aiMatches', matchId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createNotification(input) {
  const id = makeId('notif');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      ...stripUndefined(input),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(notificationId) {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createClaimRequest(claim) {
  const id = makeId('claim');
  const path = `claimRequests/${id}`;
  try {
    await setDoc(doc(db, 'claimRequests', id), {
      ...stripUndefined(claim),
      status: 'PENDING',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchUserClaims(uid) {
  const path = 'claimRequests';
  try {
    const [asClaimant, asOwner] = await Promise.all([
      getDocs(query(collection(db, path), where('claimantId', '==', uid), limit(30))),
      getDocs(query(collection(db, path), where('reportOwnerId', '==', uid), limit(30))),
    ]);
    const map = new Map();
    for (const d of [...asClaimant.docs, ...asOwner.docs]) {
      map.set(d.id, { id: d.id, ...d.data() });
    }
    return Array.from(map.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateClaimStatus(claimId, updates) {
  const path = `claimRequests/${claimId}`;
  try {
    await updateDoc(doc(db, 'claimRequests', claimId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function getOrCreateConversation(params) {
  const sorted = [params.currentUid, params.otherUid].sort();
  const convId = `conv_${sorted[0].slice(0, 20)}_${sorted[1].slice(0, 20)}_${params.reportId.slice(0, 20)}`;
  const ref = doc(db, 'conversations', convId);
  try {
    const existing = await getDoc(ref).catch(() => null);
    if (existing?.exists()) {
      return { id: existing.id, ...existing.data() };
    }
    const payload = {
      reportId: params.reportId,
      reportTitle: params.reportTitle,
      participantIds: sorted,
      participantNames: {
        [params.currentUid]: params.currentName,
        [params.otherUid]: params.otherName,
      },
      lastMessage: '',
      isModerated: Boolean(params.isModerated),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return { id: convId, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function fetchUserConversations(uid) {
  const path = 'conversations';
  try {
    const q = query(
      collection(db, path),
      where('participantIds', 'array-contains', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function persistChatMessage(conversationId, msg) {
  const msgId = makeId('msg');
  const batch = writeBatch(db);
  batch.set(doc(db, 'conversations', conversationId, 'messages', msgId), {
    ...msg,
    readBy: [msg.senderId],
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'conversations', conversationId), {
    lastMessage: msg.text.slice(0, 400),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    return msgId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${conversationId}/messages/${msgId}`);
  }
}

export async function toggleSavedReport(uid, reportId, isSaved) {
  const savedId = `save_${uid.slice(0, 24)}_${reportId.slice(0, 48)}`;
  const path = `savedReports/${savedId}`;
  try {
    if (isSaved) {
      await deleteDoc(doc(db, 'savedReports', savedId));
    } else {
      await setDoc(doc(db, 'savedReports', savedId), {
        userId: uid,
        reportId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchSavedReportIds(uid) {
  const path = 'savedReports';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data().reportId);
  } catch {
    return [];
  }
}

export async function submitReportFlag(input) {
  const id = makeId('flag');
  const path = `reportsAndFlags/${id}`;
  try {
    await setDoc(doc(db, 'reportsAndFlags', id), {
      ...stripUndefined(input),
      status: 'OPEN',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchCategories() {
  try {
    const snap = await getDocs(query(collection(db, 'categories'), where('isActive', '==', true), limit(50)));
    if (snap.empty) {
      return DEFAULT_CATEGORIES;
    }
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export async function fetchAdminCategories() {
  const path = 'categories';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchSuccessStories() {
  try {
    const snap = await getDocs(
      query(collection(db, 'successStories'), where('moderationStatus', '==', 'APPROVED'), limit(12))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    }));
  } catch {
    return [];
  }
}

export async function submitSuccessStory(story) {
  const id = makeId('story');
  const path = `successStories/${id}`;
  try {
    await setDoc(doc(db, 'successStories', id), {
      ...stripUndefined(story),
      moderationStatus: 'PENDING',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function writeAuditLog(input) {
  const id = makeId('audit');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      ...input,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking
  }
}

export async function fetchAdminUsers() {
  const path = 'userProfiles';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => d.data());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAuditLogsAdmin() {
  const path = 'auditLogs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(80)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchFlagsAdmin() {
  const path = 'reportsAndFlags';
  try {
    const snap = await getDocs(query(collection(db, path), limit(80)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function moderateReportAdmin(reportId, moderationStatus, actorId, actorEmail) {
  await updateDoc(doc(db, 'reports', reportId), {
    moderationStatus,
    updatedAt: serverTimestamp(),
  });
  await writeAuditLog({
    actorId,
    actorEmail,
    action: `REPORT_${moderationStatus}`,
    targetType: 'REPORT',
    targetId: reportId,
    summary: `Changed report ${reportId} moderation status to ${moderationStatus}`,
  });
}

export async function updateCategoryAdmin(catId, data, actorId, actorEmail) {
  const categoryRef = doc(db, 'categories', catId);
  let existed = false;
  try {
    const existing = await getDoc(categoryRef);
    existed = existing.exists();
    await setDoc(categoryRef, {
      nameEn: data.nameEn,
      nameNe: data.nameNe,
      subcategories: data.subcategories || [],
      isActive: data.isActive ?? true,
      sortOrder: data.sortOrder ?? 99,
      ...(!existed ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    }, { merge: true });
  } catch (err) {
    handleFirestoreError(err, existed ? OperationType.UPDATE : OperationType.CREATE, `categories/${catId}`);
  }
  await writeAuditLog({
    actorId,
    actorEmail,
    action: existed ? 'CATEGORY_UPDATE' : 'CATEGORY_CREATE',
    targetType: 'CATEGORY',
    targetId: catId,
    summary: `${existed ? 'Updated' : 'Created'} category ${data.nameEn}`,
  });
}

export async function deleteCategoryAdmin(catId, actorId, actorEmail) {
  const path = `categories/${catId}`;
  try {
    await deleteDoc(doc(db, 'categories', catId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
  await writeAuditLog({
    actorId,
    actorEmail,
    action: 'CATEGORY_DELETE',
    targetType: 'CATEGORY',
    targetId: catId,
    summary: `Deleted category ${catId}`,
  });
}

export function exportReportsToCsv(reports, filename = 'haraayo_vetiyo_reports.csv') {
  const headers = [
    'Report Code',
    'Type',
    'Status',
    'Moderation',
    'Title',
    'Item/Person',
    'Category',
    'Province',
    'District',
    'Local Level',
    'Event Date',
  ];
  const rows = reports.map((r) => [
    r.reportCode,
    r.type,
    r.status,
    r.moderationStatus,
    r.title,
    r.itemName,
    r.category,
    r.province,
    r.district,
    r.localLevel || '',
    r.eventDate,
  ]);
  const escape = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [headers.map(escape).join(','), ...rows.map((row) => row.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function getTypeBadgeClasses(type) {
  switch (type) {
    case 'LOST':
      return 'text-[#B45309] bg-[#FFB454]/20';
    case 'FOUND':
      return 'text-[#0F766E] bg-[#13A89E]/15';
    case 'MISSING_PERSON':
      return 'text-[#B91C1C] bg-red-100';
    case 'FOUND_PERSON':
    default:
      return 'text-[#2457C5] bg-[#2457C5]/10';
  }
}
