import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  PhoneCall,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { DEFAULT_CATEGORIES } from '../data/categoriesAndContent.js';
import { NEPAL_PROVINCES, getDistrictCoordinates, getDistrictsByProvince } from '../data/nepalLocations.js';
import { NepalLocationSelector } from '../components/NepalLocationSelector.jsx';
import { apiUrl } from '../lib/api.js';
import {
  createFoundReportAndResolveLost,
  createNotification,
  createReportWithSecret,
  fetchReportById,
  fetchReportSecret,
  fetchUserReports,
  getReadableErrorMessage,
  linkAndMoveMatchedLostReport,
  saveAIMatchResult,
  updateReportWithSecret,
} from '../lib/firestoreService.js';

async function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process image in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error(`Unsupported or unreadable image format (${file.name}). Please use JPEG, PNG, or WebP.`));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error(`Failed to read image file (${file.name}).`));
    reader.readAsDataURL(file);
  });
}

export const ReportWizardPage = ({
  categories,
  existingReports,
  onPublished,
}) => {
  const { t, i18n } = useTranslation();
  const { user, profile, isAdmin, getIdToken } = useAuth();
  const navigate = useNavigate();
  const { id: editId } = useParams();
  const [searchParams] = useSearchParams();

  const initialType = ['LOST', 'FOUND', 'MISSING_PERSON', 'FOUND_PERSON'].includes(searchParams.get('type'))
    ? searchParams.get('type')
    : 'LOST';

  const errorRef = useRef(null);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [smartPrompt, setSmartPrompt] = useState('');
  const [error, setError] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [linkedLostId, setLinkedLostId] = useState(searchParams.get('resolveLostId') || '');
  const [myActiveLostReports, setMyActiveLostReports] = useState([]);

  const [type, setType] = useState(initialType);
  const [images, setImages] = useState([]);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState(
    initialType === 'MISSING_PERSON'
      ? 'Missing Persons'
      : initialType === 'FOUND_PERSON'
      ? 'Found Persons'
      : 'Mobile Phones'
  );
  const [subcategory, setSubcategory] = useState('');
  const [brand, setBrand] = useState('');
  const [color, setColor] = useState('');
  const [identifyingFeatures, setIdentifyingFeatures] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const [isMinor, setIsMinor] = useState(false);
  const [personAge, setPersonAge] = useState('');
  const [personGender, setPersonGender] = useState('');
  const [personHeight, setPersonHeight] = useState('');
  const [personClothing, setPersonClothing] = useState('');
  const [relationship, setRelationship] = useState('');
  const [policeReportRef, setPoliceReportRef] = useState('');

  const [location, setLocation] = useState({
    province: 'Bagmati Province',
    district: 'Kathmandu',
    localLevel: 'Kathmandu Metropolitan',
    ward: '',
    specificLocation: '',
    lat: 27.7172,
    lng: 85.324,
  });
  const [hideExactLocation, setHideExactLocation] = useState(false);
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [approxTime, setApproxTime] = useState('');
  const [dateType, setDateType] = useState('EXACT');

  const [hasTravel, setHasTravel] = useState(false);
  const [travelMode, setTravelMode] = useState('Bus');
  const [travelFrom, setTravelFrom] = useState('');
  const [travelTo, setTravelTo] = useState('');
  const [vehicleName, setVehicleName] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [flightNumber, setFlightNumber] = useState('');

  const [contactName, setContactName] = useState(profile?.displayName || user?.displayName || '');
  const [contactPhone, setContactPhone] = useState('');
  const [preferredContact, setPreferredContact] = useState('In-App Chat');
  const [hidePhonePublicly, setHidePhonePublicly] = useState(true);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [verificationPrompt, setVerificationPrompt] = useState('');
  const [verificationAnswer, setVerificationAnswer] = useState('');
  const [rewardType, setRewardType] = useState('NONE');
  const [rewardAmount, setRewardAmount] = useState(0);
  const [acceptedPolicy, setAcceptedPolicy] = useState(Boolean(editId));
  const [editOwnerId, setEditOwnerId] = useState('');

  const isPersonCase = type === 'MISSING_PERSON' || type === 'FOUND_PERSON';
  const isMissingPerson = type === 'MISSING_PERSON';
  const isFoundPerson = type === 'FOUND_PERSON';
  const reportSide = type === 'FOUND' || isFoundPerson ? 'FOUND' : 'LOST';

  const showValidationError = (msg, targetStep) => {
    setError(msg);
    if (targetStep && targetStep !== step) {
      setStep(targetStep);
    }
    window.setTimeout(() => {
      errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  };

  const selectReportType = (nextType) => {
    if (editId) return;
    setType(nextType);
    if (nextType === 'LOST' || nextType === 'MISSING_PERSON') {
      setLinkedLostId('');
    }
    if (nextType === 'MISSING_PERSON') {
      setCategory('Missing Persons');
      setSubcategory('Adult');
      setBrand('');
      setColor('');
      setVerificationPrompt('');
      setVerificationAnswer('');
      setRewardType('NONE');
      setRewardAmount(0);
      setPreferredContact((prev) => (prev === 'Verified Claim' ? 'In-App Chat' : prev));
    } else if (nextType === 'FOUND_PERSON') {
      setCategory('Found Persons');
      setSubcategory('Unidentified Person');
      setBrand('');
      setColor('');
      setVerificationPrompt('');
      setVerificationAnswer('');
      setRewardType('NONE');
      setRewardAmount(0);
      setPreferredContact((prev) => (prev === 'Verified Claim' ? 'In-App Chat' : prev));
    } else if (nextType === 'FOUND') {
      if (category === 'Missing Persons' || category === 'Found Persons') {
        setCategory('Mobile Phones');
      }
      setRewardType('NONE');
      setRewardAmount(0);
    } else if (category === 'Missing Persons' || category === 'Found Persons') {
      setCategory('Mobile Phones');
    }
  };

  useEffect(() => {
    if (!editId) return;
    let active = true;
    Promise.all([fetchReportById(editId), fetchReportSecret(editId)])
      .then(([rep, sec]) => {
        if (!active || !rep) return;
        setEditOwnerId(rep.ownerId || '');
        setType(rep.type);
        setImages(rep.images || []);
        setItemName(rep.itemName || '');
        setCategory(rep.category || 'Mobile Phones');
        setSubcategory(rep.subcategory || '');
        setBrand(rep.brand || '');
        setColor(rep.color || '');
        setIdentifyingFeatures(rep.identifyingFeatures || '');
        setTitle(rep.title || '');
        setDescription(rep.description || '');
        setIsMinor(Boolean(rep.isMinor));
        setPersonAge(rep.personAge || '');
        setPersonGender(rep.personGender || '');
        setPersonHeight(rep.personHeight || '');
        setPersonClothing(rep.personClothing || '');
        setRelationship(rep.relationship || '');
        setIsAnonymous(Boolean(rep.isAnonymous));
        const fallbackCoords = getDistrictCoordinates(rep.district || '') || { lat: 27.7172, lng: 85.324 };
        setLocation({
          province: rep.province || '',
          district: rep.district || '',
          localLevel: rep.localLevel || '',
          ward: rep.ward || '',
          specificLocation: rep.specificLocation || '',
          lat: typeof rep.lat === 'number' ? rep.lat : fallbackCoords.lat,
          lng: typeof rep.lng === 'number' ? rep.lng : fallbackCoords.lng,
        });
        setHideExactLocation(Boolean(rep.hideExactLocation));
        setEventDate(rep.eventDate || new Date().toISOString().slice(0, 10));
        setApproxTime(rep.approxTime || '');
        setDateType(rep.dateType || 'EXACT');
        setRewardType(rep.rewardType || 'NONE');
        setRewardAmount(rep.rewardAmount || 0);
        setVerificationPrompt(rep.verificationPrompt || '');
        if (rep.travelInfo && typeof rep.travelInfo === 'object' && rep.travelInfo.mode) {
          setHasTravel(true);
          setTravelMode(rep.travelInfo.mode || 'Bus');
          setTravelFrom(rep.travelInfo.from || '');
          setTravelTo(rep.travelInfo.to || '');
          setVehicleName(rep.travelInfo.vehicleName || '');
          setVehicleNumber(rep.travelInfo.vehicleNumber || '');
          setFlightNumber(rep.travelInfo.flightNumber || '');
        }
        if (sec) {
          if (sec.contactName) setContactName(sec.contactName);
          if (sec.contactPhone) setContactPhone(sec.contactPhone);
          if (sec.preferredContact) setPreferredContact(sec.preferredContact);
          if (typeof sec.hidePhonePublicly === 'boolean') setHidePhonePublicly(sec.hidePhonePublicly);
          if (sec.verificationAnswer) setVerificationAnswer(sec.verificationAnswer);
          if (sec.policeReportRef) setPoliceReportRef(sec.policeReportRef);
        }
        setAcceptedPolicy(true);
      })
      .catch((err) => {
        if (active) setError(getReadableErrorMessage(err, 'Unable to load existing report for editing.'));
      });
    return () => {
      active = false;
    };
  }, [editId]);

  useEffect(() => {
    if (user && !contactName) setContactName(profile?.displayName || user.displayName || 'Community Member');
  }, [user, profile?.displayName]);

  useEffect(() => {
    if (!user?.uid || editId) {
      setMyActiveLostReports([]);
      return;
    }
    let active = true;
    fetchUserReports(user.uid)
      .then((list) => {
        if (!active) return;
        setMyActiveLostReports(
          (list || []).filter(
            (r) => (r.type === 'LOST' || r.type === 'MISSING_PERSON') && r.status === 'ACTIVE'
          )
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user?.uid, editId]);

  const targetLostType = type === 'FOUND_PERSON' ? 'MISSING_PERSON' : 'LOST';
  const candidateLostReports = React.useMemo(() => {
    if (type !== 'FOUND' && type !== 'FOUND_PERSON') return [];
    const map = new Map();
    for (const r of myActiveLostReports) {
      if (r.type === targetLostType && r.status === 'ACTIVE') map.set(r.id, r);
    }
    for (const r of existingReports || []) {
      if (r.type === targetLostType && r.status === 'ACTIVE' && !map.has(r.id)) {
        map.set(r.id, r);
      }
    }
    return Array.from(map.values());
  }, [type, targetLostType, myActiveLostReports, existingReports]);

  const selectedLostReport = candidateLostReports.find((r) => r.id === linkedLostId) || null;

  const handleSelectLostToResolve = (lostId) => {
    setLinkedLostId(lostId);
    const rep = candidateLostReports.find((r) => r.id === lostId);
    if (!rep) return;
    if (!itemName.trim() && rep.itemName) setItemName(rep.itemName);
    if (!title.trim()) {
      setTitle(`Found: ${rep.itemName || rep.title}`.slice(0, 160));
    }
    if (type === 'FOUND' && rep.category) {
      setCategory(rep.category);
      if (rep.subcategory) setSubcategory(rep.subcategory);
    }
    if (!brand.trim() && rep.brand) setBrand(rep.brand);
    if (!color.trim() && rep.color) setColor(rep.color);
    if (rep.province && rep.district && !location.specificLocation) {
      const coords = getDistrictCoordinates(rep.district) || { lat: rep.lat || 27.7172, lng: rep.lng || 85.324 };
      setLocation({
        province: rep.province,
        district: rep.district,
        localLevel: rep.localLevel || '',
        ward: rep.ward || '',
        specificLocation: rep.specificLocation || '',
        lat: typeof rep.lat === 'number' ? rep.lat : coords.lat,
        lng: typeof rep.lng === 'number' ? rep.lng : coords.lng,
      });
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          <h1 className="text-xl font-bold text-[#17233D]">Sign in to file a report</h1>
          <p className="mt-2 text-sm text-slate-600">
            Verified accounts keep Haraayo Vetiyo safe against fraud and impersonation.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="mt-5 w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          <h1 className="text-xl font-bold text-[#17233D]">Verify your email first</h1>
          <p className="mt-2 text-sm text-slate-600">
            Please verify your email address before publishing reports.
          </p>
          <button
            type="button"
            onClick={() => navigate('/verify-email')}
            className="mt-5 w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold"
          >
            Verify Email
          </button>
        </div>
      </div>
    );
  }

  const activeCategories = categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES;
  const itemCategories = activeCategories.filter(
    (c) => c.nameEn !== 'Missing Persons' && c.nameEn !== 'Found Persons'
  );
  const selectedCatObj = itemCategories.find((c) => c.nameEn === category);

  const startCamera = async () => {
    setError('');
    setCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      setCameraActive(false);
      setError(
        err instanceof Error
          ? `Unable to access camera: ${err.message}. Please check permissions or use Choose Photos.`
          : 'Unable to access device camera.'
      );
    }
  };

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    setCameraActive(false);
  };

  const capturePhotoFromCamera = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopCamera();
    setUploadingImg(true);
    try {
      const token = await getIdToken();
      const resp = await fetch(apiUrl('/api/upload'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ dataUrl, filename: `camera_capture_${Date.now()}.jpg` }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.url) throw new Error(data.error || 'Failed to upload captured photo');
      setImages((prev) => [...prev, data.url].slice(0, 6));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save camera photo');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSmartAssist = async () => {
    if (!smartPrompt.trim()) return;
    setAiLoading(true);
    setError('');
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Please sign in again to use Smart Report Assistant.');
      const resp = await fetch(apiUrl('/api/ai/smart-report'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text: smartPrompt, language: i18n.language }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.extracted) throw new Error(data.error || 'AI extraction failed');
      const ex = data.extracted;
      if (ex.type && ['LOST', 'FOUND', 'MISSING_PERSON', 'FOUND_PERSON'].includes(ex.type)) {
        selectReportType(ex.type);
      }
      if (ex.title) setTitle(String(ex.title).slice(0, 160));
      if (ex.itemName) setItemName(String(ex.itemName).slice(0, 120));
      if (ex.category && ex.type !== 'MISSING_PERSON' && ex.type !== 'FOUND_PERSON') {
        const catLower = String(ex.category).toLowerCase();
        const matchedCat =
          itemCategories.find((c) => c.nameEn.toLowerCase() === catLower) ||
          itemCategories.find(
            (c) =>
              c.nameEn.toLowerCase().includes(catLower) ||
              catLower.includes(c.nameEn.toLowerCase().split(' ')[0])
          );
        if (matchedCat) setCategory(matchedCat.nameEn);
      }
      if (ex.brand) setBrand(String(ex.brand).slice(0, 80));
      if (ex.color) setColor(String(ex.color).slice(0, 60));
      if (ex.identifyingFeatures) setIdentifyingFeatures(String(ex.identifyingFeatures).slice(0, 600));
      if (ex.description) setDescription(String(ex.description).slice(0, 3000));
      if (ex.eventDate && /^\d{4}-\d{2}-\d{2}$/.test(ex.eventDate)) setEventDate(ex.eventDate);
      if (ex.province || ex.district || ex.specificLocation) {
        const matchedProv = ex.province
          ? NEPAL_PROVINCES.find(
              (p) =>
                p.name.toLowerCase() === String(ex.province).toLowerCase() ||
                p.name.toLowerCase().includes(String(ex.province).toLowerCase())
            )
          : null;
        const provName = matchedProv?.name || location.province;
        const provDistricts = getDistrictsByProvince(provName);
        const matchedDist = ex.district
          ? provDistricts.find(
              (d) =>
                d.name.toLowerCase() === String(ex.district).toLowerCase() ||
                d.name.toLowerCase().includes(String(ex.district).toLowerCase())
            )
          : null;
        const distName = matchedDist?.name || (matchedProv ? '' : location.district);
        const coords = distName ? getDistrictCoordinates(distName) : null;
        setLocation((prev) => ({
          ...prev,
          province: provName,
          district: distName,
          localLevel: matchedDist ? '' : prev.localLevel,
          ward: matchedDist ? '' : prev.ward,
          specificLocation: ex.specificLocation ? String(ex.specificLocation).slice(0, 200) : prev.specificLocation,
          lat: coords?.lat ?? prev.lat,
          lng: coords?.lng ?? prev.lng,
        }));
      }
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Smart Report Assistant failed');
    } finally {
      setAiLoading(false);
    }
  };

  const checkDuplicateBeforePublish = () => {
    const dup = existingReports.find(
      (r) =>
        r.id !== editId &&
        r.type === type &&
        r.district.toLowerCase() === location.district.toLowerCase() &&
        r.itemName.toLowerCase() === itemName.trim().toLowerCase() &&
        r.eventDate === eventDate
    );
    setDuplicateWarning(dup || null);
  };

  const validateUpToStep = (targetStep) => {
    setError('');
    if (uploadingImg) {
      showValidationError('Please wait for your photo upload to finish before continuing.', 1);
      return false;
    }
    if (targetStep >= 2) {
      if (title.trim().length < 3) {
        showValidationError(
          isPersonCase
            ? 'Please enter a headline of at least 3 characters.'
            : 'Report title must be at least 3 characters long.',
          2
        );
        return false;
      }
      if (itemName.trim().length < 2) {
        showValidationError(
          isPersonCase
            ? 'Please enter the person name or alias (at least 2 characters).'
            : 'Item name must be at least 2 characters long.',
          2
        );
        return false;
      }
      if (!isPersonCase && (!category || category.trim().length < 2)) {
        showValidationError('Please select an item category.', 2);
        return false;
      }
      if (description.trim().length < 5) {
        showValidationError('Please provide a description of at least 5 characters.', 2);
        return false;
      }
    }
    if (targetStep >= 3) {
      if (!location.province || location.province.trim().length < 2) {
        showValidationError('Please select a province in Nepal.', 3);
        return false;
      }
      if (!location.district || location.district.trim().length < 2) {
        showValidationError('Please select a district in Nepal.', 3);
        return false;
      }
      if (!eventDate || eventDate.trim().length < 4) {
        showValidationError('Please select the date this happened.', 3);
        return false;
      }
    }
    return true;
  };

  const handlePublish = async () => {
    if (!validateUpToStep(3)) return;

    const cleanContactName = (contactName || user.displayName || '').trim().slice(0, 100);
    if (!cleanContactName) {
      showValidationError('Please enter your contact name.', 4);
      return;
    }

    const parsedReward = Number(rewardAmount || 0);
    if (type === 'LOST' && rewardType === 'OFFERED' && (!Number.isFinite(parsedReward) || parsedReward < 0 || parsedReward > 10000000)) {
      showValidationError('Please enter a valid reward amount between 0 and 10,000,000 NPR.', 4);
      return;
    }

    if (!acceptedPolicy) {
      showValidationError('Please accept the Safety Guidelines & Privacy Policy before publishing.', 4);
      return;
    }

    setSubmitting(true);
    try {
      const moderationStatus = isAdmin ? 'APPROVED' : isPersonCase ? 'PENDING' : 'APPROVED';
      const fallbackCoords = getDistrictCoordinates(location.district) || { lat: 27.7172, lng: 85.324 };
      const latNum = Number(location.lat);
      const lngNum = Number(location.lng);
      const coords =
        Number.isFinite(latNum) &&
        latNum >= -90 &&
        latNum <= 90 &&
        Number.isFinite(lngNum) &&
        lngNum >= -180 &&
        lngNum <= 180
          ? { lat: latNum, lng: lngNum }
          : fallbackCoords;

      const travelInfoObj = hasTravel
        ? {
            mode: String(travelMode || 'Bus').slice(0, 40),
            from: travelFrom.trim().slice(0, 80),
            to: travelTo.trim().slice(0, 80),
            vehicleName: vehicleName.trim().slice(0, 80),
            vehicleNumber: vehicleNumber.trim().slice(0, 40),
            flightNumber: flightNumber.trim().slice(0, 40),
          }
        : null;

      const cleanOwnerName = isAnonymous
        ? 'Anonymous Reporter'
        : (profile?.displayName || user.displayName || 'Community Member').trim().slice(0, 100) || 'Community Member';

      const sharedReportFields = {
        ownerName: cleanOwnerName,
        isAnonymous: Boolean(isAnonymous),
        title: title.trim().slice(0, 160),
        itemName: itemName.trim().slice(0, 120),
        category: String(category).trim().slice(0, 80),
        subcategory: String(subcategory || '').trim().slice(0, 80),
        brand: isPersonCase ? '' : brand.trim().slice(0, 80),
        color: isPersonCase ? '' : color.trim().slice(0, 60),
        identifyingFeatures: identifyingFeatures.trim().slice(0, 600),
        description: description.trim().slice(0, 3000),
        images: images.slice(0, 6),
        province: location.province.trim().slice(0, 80),
        district: location.district.trim().slice(0, 80),
        localLevel: String(location.localLevel || '').trim().slice(0, 120),
        ward: String(location.ward || '').trim().slice(0, 10),
        specificLocation: String(location.specificLocation || '').trim().slice(0, 200),
        hideExactLocation: Boolean(hideExactLocation),
        lat: coords.lat,
        lng: coords.lng,
        ...(travelInfoObj ? { travelInfo: travelInfoObj } : {}),
        eventDate: eventDate.trim().slice(0, 40),
        approxTime: approxTime.trim().slice(0, 40),
        dateType: dateType === 'APPROXIMATE' ? 'APPROXIMATE' : 'EXACT',
        rewardType: type === 'LOST' ? rewardType : 'NONE',
        rewardAmount: type === 'LOST' && rewardType === 'OFFERED' ? Math.round(parsedReward) : 0,
        isMinor: isPersonCase ? Boolean(isMinor) : false,
        personAge: isPersonCase ? personAge.trim().slice(0, 30) : '',
        personGender: isPersonCase ? personGender.trim().slice(0, 30) : '',
        personHeight: isPersonCase ? personHeight.trim().slice(0, 40) : '',
        personClothing: isPersonCase ? personClothing.trim().slice(0, 300) : '',
        relationship: isPersonCase || type === 'FOUND' ? relationship.trim().slice(0, 80) : '',
        verificationPrompt: type === 'FOUND' ? verificationPrompt.trim().slice(0, 300) : '',
      };

      const secretFields = {
        contactName: cleanContactName,
        contactPhone: contactPhone.trim().slice(0, 30),
        contactEmail: (user.email || '').trim().slice(0, 160),
        preferredContact: String(preferredContact || 'In-App Chat').slice(0, 40),
        hidePhonePublicly: Boolean(hidePhonePublicly),
        verificationAnswer: !isPersonCase ? verificationAnswer.trim().slice(0, 500) : '',
        policeReportRef: isPersonCase ? policeReportRef.trim().slice(0, 120) : '',
      };

      if (editId) {
        await updateReportWithSecret(
          editId,
          editOwnerId || user.uid,
          sharedReportFields,
          secretFields,
          !hasTravel
        );
        onPublished();
        navigate(`/reports/${editId}`);
        return;
      }

      let created;
      let movedLostTitle = '';

      if (selectedLostReport && (type === 'FOUND' || type === 'FOUND_PERSON')) {
        created = await createFoundReportAndResolveLost(
          {
            ownerId: user.uid,
            type,
            status: 'ACTIVE',
            moderationStatus,
            expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
            ...sharedReportFields,
          },
          secretFields,
          selectedLostReport
        );
        movedLostTitle = selectedLostReport.title;
      } else {
        created = await createReportWithSecret(
          {
            ownerId: user.uid,
            type,
            status: 'ACTIVE',
            moderationStatus,
            expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
            ...sharedReportFields,
          },
          secretFields
        );
      }

      if (moderationStatus === 'APPROVED' && !created.movedFromLost) {
        let autoMatchedLost = null;
        try {
          const token = await getIdToken();
          const matchResp = await fetch(apiUrl('/api/ai/match'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ report: created, candidates: existingReports }),
          });
          if (matchResp.ok) {
            const { matches } = await matchResp.json();
            for (const m of (matches || []).slice(0, 3)) {
              await saveAIMatchResult({
                lostReportId: m.lostReportId,
                foundReportId: m.foundReportId,
                lostOwnerId: m.lostOwnerId,
                foundOwnerId: m.foundOwnerId,
                score: m.score,
                matchLevel: m.matchLevel,
                breakdown: m.breakdown,
                explanation: m.explanation,
                explanationNe: m.explanationNe,
                status: 'PENDING',
              });
              if (!autoMatchedLost && (type === 'FOUND' || type === 'FOUND_PERSON') && m.score >= 75 && m.lostReportId) {
                const candidateLost = candidateLostReports.find((r) => r.id === m.lostReportId);
                if (candidateLost) autoMatchedLost = candidateLost;
              }
              const otherOwner = m.lostOwnerId === user.uid ? m.foundOwnerId : m.lostOwnerId;
              if (otherOwner && otherOwner !== user.uid) {
                await createNotification({
                  userId: otherOwner,
                  type: 'AI_MATCH',
                  title: `Possible AI Match (${m.score}%) found`,
                  titleNe: `सम्भावित AI मिलान (${m.score}%) भेटियो`,
                  body: `A new report "${created.title}" may match your post.`.slice(0, 500),
                  bodyNe: `तपाईंको पोस्टसँग मिल्दोजुल्दो "${created.title}" रिपोर्ट भेटिएको छ।`.slice(0, 600),
                  link: '/find-ai-match',
                });
              }
            }
          }
        } catch {
          // Non-blocking
        }

        if (!autoMatchedLost && (type === 'FOUND' || type === 'FOUND_PERSON')) {
          const normItem = itemName.trim().toLowerCase();
          autoMatchedLost =
            myActiveLostReports.find(
              (r) =>
                r.type === targetLostType &&
                r.status === 'ACTIVE' &&
                ((normItem && r.itemName?.trim().toLowerCase() === normItem) ||
                  (r.category === category &&
                    brand.trim() &&
                    r.brand?.trim().toLowerCase() === brand.trim().toLowerCase() &&
                    r.district === location.district))
            ) || null;
        }

        if (autoMatchedLost) {
          const moved = await linkAndMoveMatchedLostReport(created, autoMatchedLost);
          if (moved) movedLostTitle = autoMatchedLost.title;
        }
      }

      onPublished();
      navigate(`/reports/${created.id}`, movedLostTitle ? { state: { movedFromLostTitle: movedLostTitle } } : undefined);
    } catch (err) {
      showValidationError(getReadableErrorMessage(err, 'Failed to publish report. Please check your entries and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    { num: 1, label: i18n.language === 'ne' ? 'प्रकार र फोटो' : 'Type & Photos' },
    {
      num: 2,
      label: isPersonCase
        ? i18n.language === 'ne'
          ? 'व्यक्ति विवरण'
          : 'Person Details'
        : i18n.language === 'ne'
        ? 'सामान विवरण'
        : 'Item Details',
    },
    {
      num: 3,
      label: i18n.language === 'ne' ? 'स्थान र मिति' : 'Location & Date',
    },
    {
      num: 4,
      label: i18n.language === 'ne' ? 'सम्पर्क र प्रकाशन' : 'Contact & Publish',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto px-3.5 sm:px-6 py-6 sm:py-8 space-y-5">
      <div>
        <h1 className="text-xl sm:text-3xl font-bold text-[#17233D]">
          {editId
            ? t('form.editTitle')
            : isMissingPerson
            ? i18n.language === 'ne'
              ? 'हराएको व्यक्ति रिपोर्ट गर्नुहोस्'
              : 'Report a Missing Person'
            : isFoundPerson
            ? i18n.language === 'ne'
              ? 'भेटिएको व्यक्ति रिपोर्ट गर्नुहोस्'
              : 'Report a Found Person'
            : reportSide === 'FOUND'
            ? 'Create Found Report'
            : 'Create Lost Report'}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-500">
          {isPersonCase
            ? 'Dedicated, privacy-moderated form for missing or found individuals in Nepal.'
            : 'Simple 4-step form with automatic AI matching across Nepal.'}
        </p>
      </div>

      {/* Compact 4-Step Progress Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {steps.map((s) => (
          <button
            key={s.num}
            type="button"
            onClick={() => {
              if (s.num <= step) {
                setError('');
                setStep(s.num);
              } else if (validateUpToStep(s.num - 1)) {
                if (s.num === 4) checkDuplicateBeforePublish();
                setStep(s.num);
              }
            }}
            className={`px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition-colors border ${
              step === s.num
                ? 'bg-[#2457C5] text-white border-[#2457C5]'
                : step > s.num
                ? 'bg-[#13A89E]/12 text-[#0F766E] border-[#13A89E]/30'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            <span className="font-mono mr-1">0{s.num}</span>
            <span>{s.label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div
          ref={errorRef}
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Main Step Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-7 shadow-sm space-y-6">
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base sm:text-lg font-bold text-[#17233D]">
                  1. What would you like to report?
                </h2>
                {editId && (
                  <span className="text-[11px] text-slate-500 font-medium">
                    Type cannot be changed when editing
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'LOST',
                    label: i18n.language === 'ne' ? 'सामान हरायो (Lost Item)' : 'Lost Item / Belonging',
                    desc: 'Lost phone, wallet, citizenship, passport, keys, or pet — you can offer an appreciation or reward',
                    accent: 'border-[#FFB454] bg-[#FFB454]/10',
                  },
                  {
                    id: 'FOUND',
                    label: i18n.language === 'ne' ? 'सामान भेटियो (Found Item)' : 'Found Item / Belonging',
                    desc: 'Help return an item you discovered using an ownership verification question',
                    accent: 'border-[#13A89E] bg-[#13A89E]/10',
                  },
                  {
                    id: 'MISSING_PERSON',
                    label: i18n.language === 'ne' ? 'व्यक्ति हराउनुभयो (Missing Person)' : 'Lost / Missing Person',
                    desc: 'Person-specific form: age, clothing, physical traits, last seen & Nepal Police diary ref',
                    accent: 'border-red-500 bg-red-50',
                  },
                  {
                    id: 'FOUND_PERSON',
                    label: i18n.language === 'ne' ? 'व्यक्ति भेटिनुभयो (Found Person)' : 'Found / Unidentified Person',
                    desc: 'Person-specific form: physical traits, clothing, safe custody location & helpline',
                    accent: 'border-[#2457C5] bg-[#2457C5]/10',
                  },
                ]
                  .filter((opt) =>
                    reportSide === 'FOUND'
                      ? opt.id === 'FOUND' || opt.id === 'FOUND_PERSON'
                      : opt.id === 'LOST' || opt.id === 'MISSING_PERSON'
                  )
                  .map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(editId)}
                    onClick={() => selectReportType(opt.id)}
                    className={`text-left p-4 rounded-xl border-2 transition-colors ${
                      type === opt.id ? opt.accent : 'border-slate-200 bg-white hover:border-slate-300'
                    } ${editId && type !== opt.id ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <div className="font-bold text-sm text-[#17233D]">{opt.label}</div>
                    <div className="mt-1 text-xs text-slate-600">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {!editId && (type === 'FOUND' || type === 'FOUND_PERSON') && candidateLostReports.length > 0 && (
              <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 space-y-2.5">
                <div className="text-xs font-bold text-[#0F766E]">
                  {type === 'FOUND_PERSON'
                    ? 'Did you find someone from an active Missing Person alert?'
                    : 'Found an item or device already listed as Lost?'}
                </div>
                <select
                  value={linkedLostId}
                  onChange={(e) => handleSelectLostToResolve(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-teal-200 bg-white text-xs sm:text-sm text-[#17233D]"
                >
                  <option value="">No — publish as a standalone Found report</option>
                  {candidateLostReports.some((r) => r.ownerId === user.uid) && (
                    <optgroup label="Your Active Lost Reports (Auto-moves to Found)">
                      {candidateLostReports
                        .filter((r) => r.ownerId === user.uid)
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            [Yours] {r.title} ({r.reportCode}) — {r.district}
                          </option>
                        ))}
                    </optgroup>
                  )}
                  {candidateLostReports.some((r) => r.ownerId !== user.uid) && (
                    <optgroup label="Community Active Lost Reports">
                      {candidateLostReports
                        .filter((r) => r.ownerId !== user.uid)
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title} ({r.reportCode}) — {r.district}
                          </option>
                        ))}
                    </optgroup>
                  )}
                </select>
                <p className="text-[11px] text-[#0F766E]">
                  {selectedLostReport
                    ? `Publishing this Found report will automatically move "${selectedLostReport.title}" out of Lost and into Found.`
                    : 'Optional: If you select a matching Lost report (or if AI finds a strong match), it automatically moves from Lost to Found upon publishing.'}
                </p>
              </div>
            )}

            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h3 className="text-sm font-bold text-[#17233D]">
                {isPersonCase ? 'Upload Clear Recent Photo(s)' : 'Upload Item Photos (Optional, up to 6)'}
              </h3>
              <p className="text-xs text-slate-500">
                {isPersonCase
                  ? 'Upload a clear, respectful face/full-length photo to help community members identify them.'
                  : 'Avoid showing full Citizenship, Passport, or IMEI numbers directly in photos.'}
              </p>
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-[#2457C5] text-[#2457C5] text-sm font-medium cursor-pointer hover:bg-[#2457C5]/5">
                  <Upload className="w-4 h-4" />
                  <span>{uploadingImg ? 'Uploading...' : 'Choose Photos'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploadingImg || cameraActive}
                    className="hidden"
                    onChange={(e) => {
                      const files = e.target.files;
                      if (files && files.length > 0) {
                        // reuse file handler logic
                        const fileList = files;
                        const inputEl = e.target;
                        (async () => {
                          const remainingSlots = 6 - images.length;
                          if (remainingSlots <= 0) {
                            setError('You can upload up to 6 photos per report.');
                            if (inputEl) inputEl.value = '';
                            return;
                          }
                          setUploadingImg(true);
                          setError('');
                          try {
                            const token = await getIdToken();
                            if (!token) throw new Error('Please sign in again before uploading photos.');
                            const uploaded = [];
                            for (const file of Array.from(fileList).slice(0, remainingSlots)) {
                              if (!file.type.startsWith('image/')) continue;
                              const compressed = await compressImageToDataUrl(file);
                              const resp = await fetch(apiUrl('/api/upload'), {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${token}`,
                                },
                                body: JSON.stringify({ dataUrl: compressed, filename: file.name }),
                              });
                              const data = await resp.json().catch(() => ({}));
                              if (!resp.ok || !data.url) throw new Error(data.error || 'Image upload failed');
                              uploaded.push(data.url);
                            }
                            if (uploaded.length === 0) {
                              setError('Please select valid JPEG, PNG, or WebP image files.');
                            } else {
                              setImages((prev) => [...prev, ...uploaded].slice(0, 6));
                            }
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Image upload failed');
                          } finally {
                            setUploadingImg(false);
                            if (inputEl) inputEl.value = '';
                          }
                        })();
                      }
                    }}
                  />
                </label>

                <button
                  type="button"
                  disabled={uploadingImg || cameraActive}
                  onClick={startCamera}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
                >
                  <Camera className="w-4 h-4 text-[#13A89E]" />
                  <span>Take Photo (Camera)</span>
                </button>
              </div>

              {cameraActive && (
                <div className="relative rounded-2xl overflow-hidden bg-black border border-slate-300 p-3 space-y-3">
                  <div className="relative aspect-[4/3] w-full bg-slate-900 rounded-xl overflow-hidden">
                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  </div>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={capturePhotoFromCamera}
                      className="px-6 py-2.5 rounded-xl bg-[#13A89E] text-white text-sm font-bold shadow hover:bg-[#0f8e85]"
                    >
                      Capture Photo
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-5 py-2.5 rounded-xl bg-slate-700 text-white text-sm font-medium hover:bg-slate-600"
                    >
                      Cancel Camera
                    </button>
                  </div>
                </div>
              )}

              {images.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                  {images.map((url, idx) => (
                    <div
                      key={url + idx}
                      className="relative rounded-xl overflow-hidden border border-slate-200 aspect-[4/3] bg-slate-100"
                    >
                      <img src={url} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImages(images.filter((_, i) => i !== idx))}
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600 text-white shadow"
                        aria-label="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 2 && isPersonCase && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#17233D]">
                2. {isMissingPerson ? 'Missing Person Profile & Physical Details' : 'Found Person Profile & Safe Custody Details'}
              </h2>
              {!editId && (
                <button
                  type="button"
                  onClick={() => selectReportType(isMissingPerson ? 'LOST' : 'FOUND')}
                  className="text-xs font-semibold text-[#2457C5] hover:underline"
                >
                  Reporting an item instead? Switch back
                </button>
              )}
            </div>

            <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3 text-xs text-red-900">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">
                  {isMissingPerson
                    ? 'Missing Person Safety & Police Alert'
                    : 'Found Person Care & Police Coordination'}
                </p>
                <p>
                  {isMissingPerson
                    ? 'Always notify Nepal Police (100) or Child Helpline (1098) immediately. All Missing Person posts go through moderator verification before appearing publicly.'
                    : 'If you have found a child or vulnerable adult, please contact the nearest Nepal Police station (100) or Child Helpline (1098) right away for safe custody.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {isMissingPerson ? 'Missing Person Alert Headline *' : 'Found Person Alert Headline *'}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    isMissingPerson
                      ? 'e.g. Missing 68-year-old man last seen near Kalanki Chowk'
                      : 'e.g. Found 6-year-old boy near Phidim Bus Park'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {isMissingPerson ? "Person's Full Name *" : 'Name / Alias (or "Unknown") *'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder={isMissingPerson ? 'Full legal name or nickname' : 'Name given by person or "Unknown"'}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Person Group</label>
                <select
                  value={subcategory}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSubcategory(val);
                    if (val.toLowerCase().includes('child') || val.toLowerCase().includes('minor')) {
                      setIsMinor(true);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                >
                  {(isMissingPerson
                    ? ['Adult', 'Minor / Child', 'Senior Citizen']
                    : ['Unidentified Person', 'Found Child', 'Elderly Person', 'Adult']
                  ).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {isMissingPerson ? 'Your Relationship to Person' : 'Where Person Is Safely Kept / Reported'}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder={
                    isMissingPerson
                      ? 'e.g. Son, Mother, Sibling, Friend'
                      : 'e.g. Local Police Post, Ward Office, Hospital'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Approximate Age</label>
                <input
                  type="text"
                  maxLength={30}
                  value={personAge}
                  onChange={(e) => setPersonAge(e.target.value)}
                  placeholder="e.g. 12 years / ~65 years"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Gender</label>
                <select
                  value={personGender}
                  onChange={(e) => setPersonGender(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Height / Physical Build</label>
                <input
                  type="text"
                  maxLength={40}
                  value={personHeight}
                  onChange={(e) => setPersonHeight(e.target.value)}
                  placeholder="e.g. 5ft 4in, slim build"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {isMissingPerson ? 'Clothing When Last Seen' : 'Clothing Currently Wearing'}
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={personClothing}
                  onChange={(e) => setPersonClothing(e.target.value)}
                  placeholder="e.g. Blue jacket, black trousers, Dhaka topi"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Distinctive Physical Marks, Hair / Complexion &amp; Languages Spoken
                </label>
                <input
                  type="text"
                  maxLength={600}
                  value={identifyingFeatures}
                  onChange={(e) => setIdentifyingFeatures(e.target.value)}
                  placeholder="e.g. Speaks Nepali & Limbu, small mole on cheek, glasses, grey hair"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <label className="sm:col-span-2 flex items-start gap-2.5 p-3 rounded-xl bg-red-50/70 border border-red-200/70 text-xs font-medium text-red-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isMinor}
                  onChange={(e) => setIsMinor(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  This report involves a minor (under 18) — applies strict child privacy safeguards and Child Helpline 1098 priority.
                </span>
              </label>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {isMissingPerson
                    ? 'Last Seen Circumstances, Medical Needs & Helpful Details *'
                    : 'Circumstances When Found, Condition & Authority Assisting *'}
                </label>
                <textarea
                  rows={4}
                  maxLength={3000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    isMissingPerson
                      ? 'Share where and when they were last seen, medical needs if urgent, and how the community can help...'
                      : 'Describe where they were found, their wellbeing, and which local police post or ward office is assisting...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && !isPersonCase && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#17233D]">
                2. {type === 'LOST' ? 'Lost Item Details (Owner Report)' : 'Found Item Details (Finder Report)'}
              </h2>
              <div
                className={`mt-2 p-3 rounded-xl border text-xs ${
                  type === 'LOST'
                    ? 'bg-[#FFB454]/10 border-[#FFB454]/40 text-[#92400E]'
                    : 'bg-[#13A89E]/10 border-[#13A89E]/30 text-[#0F766E]'
                }`}
              >
                {type === 'LOST'
                  ? 'Describe your lost item clearly. You can set an optional reward or appreciation in Step 4. If you are looking for a person instead, choose "Person" in Category below.'
                  : 'Keep one hidden detail secret so you can verify the real owner in Step 4. Rewards cannot be set on Found reports. Choose "Person" in Category if you found a person.'}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {type === 'LOST' ? 'Lost Item Headline * (min 3 characters)' : 'Found Item Headline * (min 3 characters)'}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    type === 'LOST'
                      ? 'e.g. Black Samsung Galaxy phone lost near Phidim Bus Park'
                      : 'e.g. Brown leather wallet found near Ratnapark Bus Stop'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {type === 'LOST' ? 'Lost Item Name * (min 2 characters)' : 'Found Item Name * (min 2 characters)'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Samsung Galaxy A54 / Brown Leather Wallet"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    if (nextCat === '__PERSON__') {
                      selectReportType(type === 'LOST' ? 'MISSING_PERSON' : 'FOUND_PERSON');
                      return;
                    }
                    setCategory(nextCat);
                    setSubcategory('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                >
                  {itemCategories.map((c) => (
                    <option key={c.id} value={c.nameEn}>
                      {i18n.language === 'ne' ? c.nameNe : c.nameEn}
                    </option>
                  ))}
                  {!editId && (
                    <option value="__PERSON__">
                      {type === 'LOST'
                        ? i18n.language === 'ne'
                          ? 'व्यक्ति (हराएको व्यक्ति)'
                          : 'Person (Lost / Missing Person)'
                        : i18n.language === 'ne'
                        ? 'व्यक्ति (भेटिएको व्यक्ति)'
                        : 'Person (Found Person)'}
                    </option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Subcategory</label>
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                >
                  <option value="">Select Subcategory</option>
                  {(selectedCatObj?.subcategories || []).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Brand / Model (Optional)</label>
                <input
                  type="text"
                  maxLength={80}
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Samsung, Apple, Osprey"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Color</label>
                <input
                  type="text"
                  maxLength={60}
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="e.g. Black, Olive Green"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              {type === 'FOUND' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Where Item Is Safely Kept (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    placeholder="e.g. Kept safely with me / Local Police Desk"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
              )}

              <div className={type === 'FOUND' ? 'sm:col-span-2' : ''}>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {type === 'LOST'
                    ? 'Unique Identifying Marks / Stickers'
                    : 'Visible Condition (Keep Secret Verification Details Private)'}
                </label>
                <input
                  type="text"
                  maxLength={600}
                  value={identifyingFeatures}
                  onChange={(e) => setIdentifyingFeatures(e.target.value)}
                  placeholder={
                    type === 'LOST'
                      ? 'Scratches, sticker, keychain (no full IMEI/ID numbers)'
                      : 'Outer color or damage only (do not reveal lock screen or contents)'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {type === 'LOST'
                    ? 'How & Where You Lost It * (min 5 characters)'
                    : 'Where & How You Found It * (min 5 characters)'}
                </label>
                <textarea
                  rows={4}
                  maxLength={3000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    type === 'LOST'
                      ? 'Describe when and where you last had it. Never publish full citizenship, passport, or IMEI numbers.'
                      : 'Describe where you found it and how the real owner can reach you. Keep secret verification details out of public text.'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#17233D] mb-3">
                3.{' '}
                {isMissingPerson
                  ? 'Where & When Person Was Last Seen'
                  : isFoundPerson
                  ? 'Where & When Person Was Found'
                  : type === 'LOST'
                  ? 'Where & When Item Was Lost'
                  : 'Where & When Item Was Found'}
              </h2>
              <NepalLocationSelector value={location} onChange={setLocation} showMapPicker />
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 pt-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideExactLocation}
                  onChange={(e) => setHideExactLocation(e.target.checked)}
                />
                <span>
                  {isPersonCase
                    ? 'Hide exact home/street pin publicly (shows only District & Province)'
                    : 'Hide exact street/pin publicly (shows only District & Province)'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {isMissingPerson
                    ? 'Date Last Seen *'
                    : isFoundPerson
                    ? 'Date Found *'
                    : type === 'LOST'
                    ? 'Date Lost *'
                    : 'Date Found *'}
                </label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Date Precision</label>
                <select
                  value={dateType}
                  onChange={(e) => setDateType(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                >
                  <option value="EXACT">Exact Date</option>
                  <option value="APPROXIMATE">Approximate Date</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {isMissingPerson
                    ? 'Approximate Time Last Seen'
                    : isFoundPerson
                    ? 'Approximate Time Found'
                    : 'Approximate Time'}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={approxTime}
                  onChange={(e) => setApproxTime(e.target.value)}
                  placeholder="e.g. Afternoon 2–4 PM"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2457C5] cursor-pointer">
                <input type="checkbox" checked={hasTravel} onChange={(e) => setHasTravel(e.target.checked)} />
                <span>
                  {isPersonCase
                    ? 'Was the person travelling by bus, microbus, taxi, or flight? (Optional)'
                    : 'Happened during bus, microbus, taxi, or flight travel? (Optional)'}
                </span>
              </label>
              {hasTravel && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#F7F9FC] border border-slate-200">
                  <select
                    value={travelMode}
                    onChange={(e) => setTravelMode(e.target.value)}
                    className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                  >
                    {['Bus', 'Microbus', 'Taxi', 'Domestic Flight', 'International Flight', 'Public Transport'].map(
                      (m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      )
                    )}
                  </select>
                  <input
                    type="text"
                    value={vehicleName}
                    onChange={(e) => setVehicleName(e.target.value)}
                    placeholder={travelMode.includes('Flight') ? 'Airline Name' : 'Bus / Microbus Name'}
                    className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                  />
                  <input
                    type="text"
                    value={travelFrom}
                    onChange={(e) => setTravelFrom(e.target.value)}
                    placeholder="From (e.g. Phidim)"
                    className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                  />
                  <input
                    type="text"
                    value={travelTo}
                    onChange={(e) => setTravelTo(e.target.value)}
                    placeholder="To (e.g. Kathmandu)"
                    className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                  />
                  <input
                    type="text"
                    value={travelMode.includes('Flight') ? flightNumber : vehicleNumber}
                    onChange={(e) =>
                      travelMode.includes('Flight') ? setFlightNumber(e.target.value) : setVehicleNumber(e.target.value)
                    }
                    placeholder={travelMode.includes('Flight') ? 'Flight Number' : 'Vehicle Plate Number (Optional)'}
                    className="sm:col-span-2 px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#17233D]">
                4. Privacy, Verification &amp; Publish
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Private phone numbers, secret verification answers, and police reference numbers are stored securely and never shown publicly.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Contact Name *</label>
                <input
                  type="text"
                  maxLength={100}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Private Phone Number (Hidden Publicly)
                </label>
                <input
                  type="tel"
                  maxLength={30}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+977 98XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>

              {isPersonCase ? (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {isMissingPerson
                      ? 'Nepal Police Missing Person Diary / Ref # (Optional & Private)'
                      : 'Nearest Police Post / Child Helpline 1098 Reference (Optional & Private)'}
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={policeReportRef}
                    onChange={(e) => setPoliceReportRef(e.target.value)}
                    placeholder={
                      isMissingPerson
                        ? 'e.g. District Police Office Diary # or Station Name'
                        : 'e.g. Phidim Police Beat / Helpline 1098 Ref #'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
              ) : type === 'FOUND' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Verification Question (Shown to Claimants)
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={verificationPrompt}
                      onChange={(e) => setVerificationPrompt(e.target.value)}
                      placeholder="e.g. What sticker or wallpaper is on it?"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Expected Secret Answer (Strictly Private)
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={verificationAnswer}
                      onChange={(e) => setVerificationAnswer(e.target.value)}
                      placeholder="Stored privately to check owner claims"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                    />
                  </div>
                </>
              ) : (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Private Ownership Proof / Serial Note (Strictly Private — Only You Can See)
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={verificationAnswer}
                    onChange={(e) => setVerificationAnswer(e.target.value)}
                    placeholder="e.g. Last 4 IMEI digits, hidden engraving, or lock screen photo details to prove ownership to a finder"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Preferred Contact Method</label>
                <select
                  value={preferredContact}
                  onChange={(e) => setPreferredContact(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
                >
                  <option value="In-App Chat">
                    {isPersonCase ? 'In-App Moderated Chat (Recommended)' : 'In-App Encrypted Chat (Recommended)'}
                  </option>
                  {!isPersonCase && <option value="Verified Claim">Ownership Verification Claim</option>}
                  {isPersonCase && <option value="Phone / Police Desk">Phone / Police Coordination</option>}
                  <option value="Email">Email</option>
                </select>
              </div>

              <div className="flex flex-col justify-center gap-2 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hidePhonePublicly}
                    onChange={(e) => setHidePhonePublicly(e.target.checked)}
                  />
                  <span>Keep phone number hidden publicly</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                  />
                  <span>Post publicly as Anonymous Reporter</span>
                </label>
              </div>
            </div>

            {type === 'LOST' ? (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="text-xs font-bold text-[#17233D]">
                  Optional Appreciation / Reward (Available Only for Lost Item Owners)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {['NONE', 'APPRECIATION', 'NEGOTIABLE', 'OFFERED'].map((rt) => (
                    <button
                      key={rt}
                      type="button"
                      onClick={() => setRewardType(rt)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium ${
                        rewardType === rt ? 'border-[#2457C5] bg-[#2457C5]/10 text-[#2457C5]' : 'border-slate-200'
                      }`}
                    >
                      {rt === 'NONE'
                        ? 'None'
                        : rt === 'APPRECIATION'
                        ? 'Thank You'
                        : rt === 'NEGOTIABLE'
                        ? 'Negotiable'
                        : 'NPR Reward'}
                    </button>
                  ))}
                </div>
                {rewardType === 'OFFERED' && (
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    value={rewardAmount}
                    onChange={(e) => setRewardAmount(Number(e.target.value))}
                    placeholder="Amount in NPR"
                    className="w-full sm:w-52 px-3.5 py-2 rounded-lg border border-slate-200 text-sm font-mono"
                  />
                )}
              </div>
            ) : type === 'FOUND' ? (
              <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-200 text-xs text-slate-600">
                <strong>Note:</strong> Rewards can only be set by the owner of a lost item. Finders may not request payment or withhold found property for a reward.
              </div>
            ) : null}

            {duplicateWarning && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong>Possible Duplicate:</strong> Report {duplicateWarning.reportCode} ({duplicateWarning.title}) already exists in {duplicateWarning.district} on {duplicateWarning.eventDate}.
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200 space-y-1.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#2457C5]">
                  {type} · {isPersonCase ? `${subcategory || 'Person Case'} · Moderated Desk` : category}
                </div>
                {type === 'LOST' && rewardType !== 'NONE' && (
                  <span className="text-xs font-semibold text-[#B45309]">
                    {rewardType === 'OFFERED' ? `Reward: NPR ${Number(rewardAmount || 0).toLocaleString()}` : rewardType}
                  </span>
                )}
              </div>
              <div className="font-bold text-[#17233D]">{title || '(Untitled Report)'}</div>
              {isPersonCase && (
                <div className="text-xs text-slate-700">
                  {[itemName, personAge && `Age: ${personAge}`, personGender, personHeight, isMinor ? 'Minor (<18)' : '']
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
              <div className="text-xs text-slate-600 line-clamp-2">{description || 'No description entered yet.'}</div>
              <div className="text-xs text-slate-500">
                {[location.specificLocation, location.localLevel, location.district, location.province]
                  .filter(Boolean)
                  .join(', ')}{' '}
                · {eventDate}
              </div>
            </div>

            {isPersonCase && (
              <div className="flex items-center gap-2 text-xs text-red-700 font-medium">
                <PhoneCall className="w-4 h-4 shrink-0" />
                <span>Emergency Helplines: Nepal Police 100 · Child Helpline 1098</span>
              </div>
            )}

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedPolicy}
                onChange={(e) => setAcceptedPolicy(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                {isPersonCase
                  ? 'I confirm this person alert is truthful, respects the individual’s dignity and privacy, and follows Haraayo Vetiyo’s Safety Guidelines.'
                  : 'I confirm this report is truthful, protects sensitive ID/IMEI numbers, and follows Haraayo Vetiyo’s Safety Guidelines & Privacy Policy.'}
              </span>
            </label>
          </div>
        )}

        {/* Footer Controls */}
        <div className="pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => {
              setError('');
              setStep((s) => Math.max(1, s - 1));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('form.back')}</span>
          </button>

          {step < 4 ? (
            <button
              type="button"
              disabled={uploadingImg}
              onClick={() => {
                if (!validateUpToStep(step)) return;
                if (step === 3) checkDuplicateBeforePublish();
                setStep((s) => Math.min(4, s + 1));
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8] disabled:opacity-50"
            >
              <span>{uploadingImg ? 'Uploading...' : t('form.next')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting || uploadingImg}
              onClick={handlePublish}
              className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl bg-[#13A89E] text-white text-sm font-semibold hover:bg-[#0f8e85] disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? (editId ? 'Saving...' : 'Publishing...') : editId ? 'Save Changes' : t('form.publish')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
