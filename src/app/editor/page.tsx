'use client';

import { MainPlayer } from '@/components/MainPlayer';
import { ClipControlPanel } from '@/components/ClipControlPanel';
import { EditorTools } from '@/components/EditorTools';
import { FilmStrip } from '@/components/FilmStrip';
import { AuthMenu } from '@/components/AuthMenu';
import { SafeImage } from '@/components/SafeImage';
import { usePowerHourStore } from '@/store/usePowerHourStore';
import { clipsForSave } from '@/lib/clips';
import { compressImageFile } from '@/lib/images';
import {
  consumeInviteToken,
  ensureOwnerAccessDoc,
  isInviteExpired,
  readPowerHourAccess,
  rotateInviteToken,
  saveCollaborators,
  type PublicUserProfile,
} from '@/lib/powerhourAccess';

import { useState, useEffect, Suspense, useRef } from 'react';
import { db, storage } from '@/lib/firebase';
import {
  collection,
  addDoc,
  serverTimestamp,
  getDoc,
  doc,
  updateDoc,
  getDocs,
  query,
  where,
  onSnapshot,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { logAnalyticsEvent } from '@/lib/analytics';
import { getSeededHour, isSeededHourId } from '@/data/seededHours';
import Link from 'next/link';
import { Upload, Trash2, Image as ImageIcon, Users, X } from 'lucide-react';

function EditorContent() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { clips, loadPowerHour, isFullscreen, isTvMode, setCanEdit, setPlayingPowerHour, setCurrentPlaybackSlot } = usePowerHourStore();
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [powerHourName, setPowerHourName] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [collaborators, setCollaborators] = useState<string[]>([]);
  const [collaboratorEmails, setCollaboratorEmails] = useState<string[]>([]);
  const [isCollabModalOpen, setIsCollabModalOpen] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PublicUserProfile[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [collaboratorProfiles, setCollaboratorProfiles] = useState<Record<string, PublicUserProfile>>({});
  const [inviteToken, setInviteToken] = useState<string>('');
  const [inviteExpired, setInviteExpired] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const searchParams = useSearchParams();
  const phId = searchParams.get('id');
  const shouldAutoPlay = searchParams.get('play') === '1';
  const lastSyncedAtRef = useRef<number>(0);
  const autoPlayedRef = useRef(false);
  const openedRef = useRef<string | null>(null);

  const isCollaborator = collaborators.includes(user?.uid || '') || collaboratorEmails.includes(user?.email?.toLowerCase() || '');
  const isSeeded = isSeededHourId(phId);
  const canEdit = !isSeeded && (!phId || (!!user && ((user.uid === ownerId) || ownerId === 'anonymous' || isCollaborator)));

  useEffect(() => {
    setCanEdit(Boolean(canEdit && (user || !phId)));
  }, [canEdit, setCanEdit, user, phId]);

  useEffect(() => {
    if (!phId) return;

    const seeded = getSeededHour(phId);
    if (seeded) {
      loadPowerHour(seeded.clips);
      const timer = window.setTimeout(() => {
        setPowerHourName(seeded.name);
        setThumbnailUrl(seeded.thumbnailUrl || '');
        setIsPublic(true);
        setOwnerId(seeded.userId);
        setLoadError(null);
      }, 0);
      if (openedRef.current !== phId) {
        openedRef.current = phId;
        void logAnalyticsEvent('power_hour_open', { hour_id: phId, source: 'editor_seeded' });
      }
      return () => window.clearTimeout(timer);
    }

    const docRef = doc(db, 'powerhours', phId);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.metadata.hasPendingWrites) return;

      if (!docSnap.exists()) {
        setLoadError('This Power Hour could not be found.');
        return;
      }

      const data = docSnap.data();
      const serverUpdatedAt = data.updatedAt?.toMillis() || 0;
      const currentLastLocalEditAt = usePowerHourStore.getState().lastLocalEditAt;
      const isRecentlyEditedLocally = Date.now() - currentLastLocalEditAt < 5000;

      if (serverUpdatedAt > lastSyncedAtRef.current && !isRecentlyEditedLocally) {
        loadPowerHour(data.clips);
        setPowerHourName(data.name || '');
        setThumbnailUrl(data.thumbnailUrl || '');
        setIsPublic(data.isPublic || false);
        setOwnerId(data.userId || null);
        setLoadError(null);
        lastSyncedAtRef.current = serverUpdatedAt;
        if (openedRef.current !== phId) {
          openedRef.current = phId;
          void logAnalyticsEvent('power_hour_open', { hour_id: phId, source: 'editor' });
        }
      }
    }, () => {
      setLoadError('This Power Hour is private or unavailable.');
    });

    return () => unsubscribe();
  }, [phId, loadPowerHour]);

  useEffect(() => {
    if (!shouldAutoPlay || !phId || autoPlayedRef.current) return;
    const hasPlayableClip = clips.some((clip) => clip.url);
    if (!hasPlayableClip) return;
    autoPlayedRef.current = true;
    setCurrentPlaybackSlot(0);
    setPlayingPowerHour(true);
    void logAnalyticsEvent('power_hour_play_start', { hour_id: phId, source: 'autoplay' });
  }, [shouldAutoPlay, phId, clips, setCurrentPlaybackSlot, setPlayingPowerHour]);

  useEffect(() => {
    if (!phId || !user || !ownerId) return;

    const loadAccess = async () => {
      try {
        if (user.uid === ownerId) {
          const hourSnap = await getDoc(doc(db, 'powerhours', phId));
          const legacy = hourSnap.exists() ? hourSnap.data() : {};
          const access = await ensureOwnerAccessDoc(phId, {
            inviteToken: typeof legacy.inviteToken === 'string' ? legacy.inviteToken : undefined,
            collaborators: Array.isArray(legacy.collaborators) ? legacy.collaborators : [],
            collaboratorEmails: Array.isArray(legacy.collaboratorEmails) ? legacy.collaboratorEmails : [],
          });
          setCollaborators(access.collaborators);
          setCollaboratorEmails(access.collaboratorEmails);
          setInviteToken(access.inviteToken);
          setInviteExpired(isInviteExpired(access.inviteTokenExpiresAt));
          return;
        }

        const access = await readPowerHourAccess(phId);
        if (access) {
          setCollaborators(access.collaborators);
          setCollaboratorEmails(access.collaboratorEmails);
          setInviteToken(access.inviteToken);
          setInviteExpired(isInviteExpired(access.inviteTokenExpiresAt));
        }
      } catch (error) {
        console.error('Failed to load collaboration access:', error);
      }
    };

    loadAccess();
  }, [phId, user, ownerId]);

  useEffect(() => {
    if (!phId || isSeeded || !canEdit || clips.every((clip) => clip.url === '')) return;

    const autoSave = async () => {
      try {
        setIsSaving(true);
        await updateDoc(doc(db, 'powerhours', phId), {
          clips: clipsForSave(clips),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        console.error('Auto-save failed:', error);
      } finally {
        setIsSaving(false);
      }
    };

    const timeout = setTimeout(autoSave, 2000);
    return () => clearTimeout(timeout);
  }, [clips, phId, canEdit, isSeeded]);

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setIsUploading(true);
    try {
      const compressed = await compressImageFile(file);
      const storageRef = ref(storage, `thumbnails/${user.uid}/ph_${Date.now()}.jpg`);
      await uploadBytes(storageRef, compressed, { contentType: 'image/jpeg' });
      const url = await getDownloadURL(storageRef);
      setThumbnailUrl(url);
    } catch (error) {
      console.error('Thumbnail upload failed:', error);
    } finally {
      setIsUploading(false);
    }
  };

  useEffect(() => {
    const inviteParam = searchParams.get('invite');
    if (inviteParam && user && phId && ownerId && user.uid !== ownerId) {
      if (!collaborators.includes(user.uid)) {
        consumeInviteToken(phId, user.uid, inviteParam)
          .then(() => {
            setCollaborators((current) => (current.includes(user.uid) ? current : [...current, user.uid]));
          })
          .catch(async () => {
            try {
              await updateDoc(doc(db, 'powerhours', phId), {
                collaborators: [...collaborators, user.uid],
                consumedToken: inviteParam,
              });
              setCollaborators((current) => (current.includes(user.uid) ? current : [...current, user.uid]));
            } catch (legacyError) {
              console.error('Failed to consume invite token:', legacyError);
            }
          });
      }
    }
  }, [user, searchParams, phId, ownerId, collaborators]);

  const handleUserSearch = async (val: string) => {
    setUserSearchQuery(val);
    if (val.length < 2) {
      setSearchResults([]);
      return;
    }
    setIsSearchingUsers(true);
    try {
      const results: PublicUserProfile[] = [];
      if (val.includes('@')) {
        const emailSnap = await getDoc(doc(db, 'emailIndex', val.trim().toLowerCase()));
        if (emailSnap.exists()) {
          const data = emailSnap.data();
          results.push({
            uid: data.uid,
            displayName: data.displayName || '',
            photoURL: data.photoURL || '',
            email: val.trim().toLowerCase(),
          });
        }
      }

      const publicUsers = await getDocs(query(collection(db, 'users'), where('isProfilePublic', '==', true)));
      publicUsers.docs.forEach((userDoc) => {
        const data = userDoc.data();
        const displayName = typeof data.displayName === 'string' ? data.displayName : '';
        if (displayName.toLowerCase().includes(val.toLowerCase()) && !results.some((item) => item.uid === userDoc.id)) {
          results.push({
            uid: userDoc.id,
            displayName,
            photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
          });
        }
      });
      setSearchResults(results);
    } catch (err) {
      console.error('User search failed:', err);
    } finally {
      setIsSearchingUsers(false);
    }
  };

  const addCollaborator = async (targetUser: PublicUserProfile) => {
    if (!phId || collaborators.includes(targetUser.uid)) return;
    const newCollabs = [...collaborators, targetUser.uid];
    const newEmails = targetUser.email && !collaboratorEmails.includes(targetUser.email)
      ? [...collaboratorEmails, targetUser.email]
      : collaboratorEmails;

    setCollaborators(newCollabs);
    setCollaboratorEmails(newEmails);
    await saveCollaborators(phId, newCollabs, newEmails);
  };

  const addCollaboratorByEmail = async (email: string) => {
    if (!phId || !email.includes('@')) return;
    const normalized = email.trim().toLowerCase();
    if (collaboratorEmails.includes(normalized)) return;

    const newEmails = [...collaboratorEmails, normalized];
    setCollaboratorEmails(newEmails);
    await saveCollaborators(phId, collaborators, newEmails);
    setUserSearchQuery('');
  };

  const removeCollaborator = async (uid: string) => {
    if (!phId) return;
    const newCollabs = collaborators.filter((id) => id !== uid);
    setCollaborators(newCollabs);
    await saveCollaborators(phId, newCollabs, collaboratorEmails);
  };

  const removeCollaboratorEmail = async (email: string) => {
    if (!phId) return;
    const newEmails = collaboratorEmails.filter((item) => item !== email);
    setCollaboratorEmails(newEmails);
    await saveCollaborators(phId, collaborators, newEmails);
  };

  useEffect(() => {
    if (!isCollabModalOpen || collaborators.length === 0) return;

    const fetchCollabProfiles = async () => {
      const newProfiles: Record<string, PublicUserProfile> = { ...collaboratorProfiles };
      let updated = false;

      for (const id of collaborators) {
        if (!newProfiles[id]) {
          const userDoc = await getDoc(doc(db, 'users', id));
          if (userDoc.exists()) {
            const data = userDoc.data();
            newProfiles[id] = {
              uid: id,
              displayName: typeof data.displayName === 'string' ? data.displayName : '',
              photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
            };
            updated = true;
          }
        }
      }

      if (updated) setCollaboratorProfiles(newProfiles);
    };

    fetchCollabProfiles();
  }, [collaborators, isCollabModalOpen, collaboratorProfiles]);

  const handleRotateInvite = async () => {
    if (!phId) return;
    const access = await rotateInviteToken(phId);
    setInviteToken(access.inviteToken);
    setInviteExpired(false);
  };

  const handleSave = async () => {
    if (!powerHourName.trim() || !user) return;
    setIsSaving(true);

    try {
      const data = {
        name: powerHourName,
        isPublic,
        status: 'saved',
        thumbnailUrl,
        userId: user.uid,
        userDisplayName: user.displayName || 'User',
        clips: clipsForSave(clips),
        updatedAt: serverTimestamp(),
      };

      if (phId && canEdit) {
        const updateData = { ...data, userId: ownerId && ownerId !== 'anonymous' ? ownerId : user.uid };
        await updateDoc(doc(db, 'powerhours', phId), updateData);
        if (user.uid === ownerId || !ownerId) {
          await ensureOwnerAccessDoc(phId, {});
        }
      } else {
        const docRef = await addDoc(collection(db, 'powerhours'), {
          ...data,
          createdAt: serverTimestamp(),
        });
        await ensureOwnerAccessDoc(docRef.id, {});
        router.push(`?id=${docRef.id}`);
      }

      setIsSaveModalOpen(false);
      void logAnalyticsEvent('editor_save', { hour_id: phId || 'new', is_public: isPublic });
    } catch (error) {
      console.error('Error saving PowerHour:', error);
      alert('Failed to save. Check your connection or Firestore rules.');
    } finally {
      setIsSaving(false);
    }
  };

  if (loadError) {
    return (
      <div className="h-screen w-screen bg-background flex flex-col items-center justify-center gap-4 text-center p-6">
        <h1 className="text-3xl font-black italic text-primary">SESSION UNAVAILABLE</h1>
        <p className="text-text-muted font-mono text-sm uppercase tracking-widest">{loadError}</p>
        <Link href="/" className="text-[10px] font-mono text-text-muted hover:text-white uppercase tracking-widest">Return Home</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[100dvh] bg-background text-text-main overflow-hidden font-sans relative">
      {isSaveModalOpen && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 text-left">
          <div className="bg-surface-dark border border-primary rounded-lg p-8 max-w-xl w-full shadow-[0_0_50px_rgba(255,90,0,0.2)] flex flex-col gap-6">
            <h2 className="text-2xl font-black italic font-sans text-text-main tracking-tight uppercase">SAVE POWERHOUR</h2>

            <div className="flex flex-col md:flex-row gap-8">
              <div className="w-full md:w-48">
                <div className="text-[10px] font-mono text-text-muted uppercase mb-2 tracking-widest">Thumbnail</div>
                <div className="relative aspect-video bg-surface border border-surface-light rounded-lg overflow-hidden group">
                  {thumbnailUrl ? (
                    <SafeImage src={thumbnailUrl} className="object-cover" alt="Thumbnail" sizes="192px" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-text-muted gap-2">
                      <ImageIcon size={32} strokeWidth={1} />
                      <span className="text-[8px] font-mono uppercase">No Image</span>
                    </div>
                  )}
                  {(!phId || user?.uid === ownerId || ownerId === 'anonymous') && (
                    <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center cursor-pointer text-white">
                      <Upload size={20} className="mb-1" />
                      <span className="text-[8px] font-mono uppercase tracking-tighter">Upload New</span>
                      <input type="file" className="hidden" accept="image/*" onChange={handleThumbnailUpload} />
                    </label>
                  )}
                  {isUploading && (
                    <div className="absolute inset-0 bg-black/80 flex items-center justify-center">
                      <div className="w-4 h-4 border border-primary/20 border-t-primary rounded-full animate-spin" />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 flex flex-col gap-6">
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-mono text-text-muted uppercase tracking-widest ml-1">Session Name</label>
                  <input
                    type="text"
                    placeholder="e.g. 2000s Pop Bangers"
                    value={powerHourName}
                    onChange={(e) => setPowerHourName(e.target.value)}
                    className="bg-surface border border-surface-light px-4 py-3 rounded text-text-main font-mono outline-none focus:border-primary transition-colors text-sm"
                    autoFocus
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      className="w-4 h-4 rounded border-surface-light bg-surface text-primary focus:ring-primary accent-primary"
                    />
                    <span className="text-sm font-mono text-text-main group-hover:text-primary transition-colors">ADD TO PUBLIC LIBRARY</span>
                  </label>
                  <p className="text-[9px] text-text-muted font-mono ml-7 leading-tight uppercase tracking-tight">
                    Your session will be discoverable on the community grid.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-4 mt-4 pt-6 border-t border-surface-light/30">
              <button
                onClick={() => setIsSaveModalOpen(false)}
                className="px-6 py-2 font-mono text-xs text-text-muted hover:text-text-main transition-colors uppercase tracking-widest"
              >
                DISCARD
              </button>
              <button
                onClick={handleSave}
                disabled={!powerHourName.trim() || isSaving || isUploading || !user}
                className="px-10 py-2.5 font-sans font-black text-xs bg-primary text-black rounded-full hover:bg-primary-hover transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(255,90,0,0.3)] uppercase italic"
              >
                {isSaving ? 'UPLOADING DATA...' : canEdit ? 'SAVE CHANGES' : 'FORK THIS SESSION'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isCollabModalOpen && canEdit && (
        <div className="absolute inset-0 z-[60] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-surface-dark border border-primary/30 rounded-3xl p-8 max-w-2xl w-full shadow-2xl flex flex-col gap-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-black italic tracking-tighter uppercase text-primary">MANAGE COLLABORATORS</h2>
              <button
                onClick={() => setIsCollabModalOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center bg-surface-light/20 text-text-muted hover:bg-primary hover:text-black transition-all"
              >
                <X size={20} />
              </button>
            </div>

            <div className="bg-surface p-4 rounded-2xl border border-surface-light flex flex-col gap-2">
              <div className="text-[10px] font-mono text-text-muted uppercase tracking-widest ml-1">Share Invite Link</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={phId ? `${window.location.origin}${window.location.pathname}?id=${phId}&invite=${inviteToken}` : 'SAVE FIRST TO GENERATE LINK'}
                  className="flex-1 bg-surface-dark border border-surface-light p-3 rounded-xl font-mono text-[10px] text-text-muted outline-none"
                />
                <button
                  disabled={!phId || !inviteToken}
                  onClick={() => {
                    const url = `${window.location.origin}${window.location.pathname}?id=${phId}&invite=${inviteToken}`;
                    navigator.clipboard.writeText(url);
                    alert('Link copied to clipboard!');
                  }}
                  className="bg-primary text-black px-4 py-2 rounded-xl font-bold text-xs hover:bg-primary-hover transition-all disabled:opacity-50"
                >
                  COPY
                </button>
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[9px] font-mono text-text-muted uppercase tracking-tight">
                  {inviteExpired ? 'This invite link has expired. Rotate it to share a new one.' : 'Invite links expire after 7 days.'}
                </p>
                <button
                  onClick={handleRotateInvite}
                  disabled={!phId}
                  className="text-[10px] font-mono text-primary uppercase tracking-widest disabled:opacity-50"
                >
                  Rotate Link
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="relative">
                <input
                  type="text"
                  placeholder="SEARCH USERS BY NAME OR EMAIL..."
                  value={userSearchQuery}
                  onChange={(e) => handleUserSearch(e.target.value)}
                  className="w-full bg-surface border border-surface-light p-4 rounded-xl font-mono text-sm outline-none focus:border-primary transition-all"
                />
                {isSearchingUsers && (
                  <div className="absolute right-4 top-4">
                    <div className="w-5 h-5 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
                  </div>
                )}
              </div>

              {searchResults.length > 0 && (
                <div className="bg-surface border border-surface-light rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                  {searchResults.map((result) => (
                    <div key={result.uid} className="flex items-center justify-between p-3 hover:bg-surface-dark border-b border-surface-light last:border-0">
                      <div className="flex items-center gap-3">
                        <div className="relative w-8 h-8 rounded-full overflow-hidden bg-surface-dark">
                          {result.photoURL && <SafeImage src={result.photoURL} alt="" className="object-cover" sizes="32px" />}
                        </div>
                        <span className="text-sm font-bold uppercase italic">{result.displayName}</span>
                      </div>
                      <button
                        onClick={() => addCollaborator(result)}
                        className="text-[10px] font-mono bg-primary/10 text-primary border border-primary/20 px-3 py-1 rounded-full hover:bg-primary hover:text-black transition-all"
                      >
                        ADD
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {userSearchQuery.includes('@') && !searchResults.some((result) => result.email === userSearchQuery.toLowerCase()) && (
                <button
                  onClick={() => addCollaboratorByEmail(userSearchQuery)}
                  className="w-full py-3 bg-surface-dark border border-dashed border-primary/30 rounded-xl text-xs font-mono text-primary hover:bg-primary/5 transition-all"
                >
                  INVITE PRIVATE USER: {userSearchQuery.toUpperCase()}
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <h3 className="text-[10px] font-mono text-text-muted uppercase tracking-[0.3em]">Active Collaborators</h3>
              <div className="flex flex-wrap gap-2">
                {collaborators.length === 0 && collaboratorEmails.length === 0 && (
                  <div className="text-[9px] font-mono text-text-muted italic">NO COLLABORATORS ADDED YET.</div>
                )}
                {collaborators.map((id) => {
                  const profile = collaboratorProfiles[id];
                  return (
                    <div key={id} className="flex items-center gap-2 bg-surface border border-surface-light px-3 py-2 rounded-xl">
                      <div className="relative w-6 h-6 rounded-full overflow-hidden bg-primary/20 flex items-center justify-center">
                        {profile?.photoURL ? (
                          <SafeImage src={profile.photoURL} alt="" className="object-cover" sizes="24px" />
                        ) : (
                          <div className="text-[8px] font-bold">ID</div>
                        )}
                      </div>
                      <span className="text-[10px] font-mono uppercase tracking-tight text-text-muted">
                        {profile?.displayName || `USER ${id.slice(0, 4)}`}
                      </span>
                      <button onClick={() => removeCollaborator(id)} className="ml-2 text-text-muted hover:text-red-500 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
                {collaboratorEmails.map((email) => (
                  <div key={email} className="flex items-center gap-2 bg-primary/5 border border-primary/20 px-3 py-2 rounded-xl">
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center">
                      <Users size={10} className="text-primary" />
                    </div>
                    <span className="text-[10px] font-mono text-primary uppercase tracking-tight">{email.split('@')[0]}</span>
                    <button onClick={() => removeCollaboratorEmail(email)} className="ml-2 text-text-muted hover:text-red-500 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {!isFullscreen && !isTvMode && (
        <header className="bg-surface-dark border-b border-surface-light shadow-md z-40 shrink-0 pt-[env(safe-area-inset-top)]">
          <div className="h-14 flex items-center px-3 md:px-6">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-primary font-black text-xl md:text-2xl tracking-tighter italic cursor-pointer hover:scale-105 transition-transform">
              MyTube<span className="text-white">61</span>
            </Link>
            <div className="hidden lg:flex items-center gap-2 text-[10px] font-mono text-text-muted bg-surface px-2 py-1 rounded border border-surface-light">
              <div className={`w-1.5 h-1.5 rounded-full ${isSaving ? 'bg-primary animate-pulse' : 'bg-green-500'}`} />
              {isSaving ? 'SYNCING...' : canEdit ? 'UP TO DATE' : 'WATCHING'}
            </div>
          </div>

          <div className="ml-auto flex items-center gap-3 md:gap-6">
            <Link
              href="/"
              className="text-[10px] font-mono tracking-widest text-text-muted hover:text-primary transition-colors flex items-center gap-2"
            >
              <div className="w-1 h-1 bg-primary rounded-full" />
              <span className="hidden sm:inline">BACK TO LIBRARY</span>
              <span className="sm:hidden text-[8px]">BACK</span>
            </Link>

            {canEdit && (
              <button
                onClick={() => setIsCollabModalOpen(true)}
                title="Manage Collaborators"
                className="text-text-muted hover:text-primary transition-colors flex items-center gap-2"
              >
                <Users size={18} />
                <span className="hidden lg:inline text-[10px] font-mono tracking-widest">COLLABORATE</span>
              </button>
            )}

            {user && (
              <button
                onClick={() => setIsSaveModalOpen(true)}
                className="text-[10px] font-mono bg-surface border border-surface-light hover:border-primary px-2 md:px-3 py-1.5 rounded transition-all tracking-widest text-text-main"
              >
                {canEdit ? 'SAVE' : 'FORK'}
                <span className="hidden sm:inline"> POWERHOUR</span>
              </button>
            )}

            <div className="hidden xs:block h-6 w-[1px] bg-surface-light" />

            <AuthMenu />
          </div>
          </div>
        </header>
      )}

      {!user && phId && !isFullscreen && !isTvMode && (
        <div className="bg-surface border-b border-surface-light px-4 py-2 text-[10px] font-mono text-text-muted uppercase tracking-widest">
          Watching as a guest. Sign in to edit or collaborate.
        </div>
      )}

      <main className={`
        flex-1 flex flex-col gap-2 md:gap-4 overflow-y-auto md:overflow-hidden bg-[radial-gradient(ellipse_at_center,_var(--color-surface)_0%,_var(--color-background)_100%)]
        ${isFullscreen || isTvMode ? 'p-0' : 'p-2 md:p-4'}
      `}>
        <div className={`
          shrink-0 md:flex-1 flex justify-center
          ${isFullscreen || isTvMode ? 'w-full h-full' : 'md:min-h-0'}
        `}>
          <div className={`
            w-full h-full transition-all duration-300
            ${isFullscreen || isTvMode ? 'max-w-none' : 'max-w-5xl'}
          `}>
            <MainPlayer />
          </div>
        </div>

        {!isFullscreen && !isTvMode && (
          <>
            <EditorTools />
            <div className="shrink-0 max-w-5xl w-full mx-auto shadow-[0_10px_30px_rgba(0,0,0,0.5)] z-10 rounded-lg overflow-hidden border border-surface-light">
              <ClipControlPanel />
            </div>
          </>
        )}
      </main>

      {!isFullscreen && !isTvMode && (
        <div className="shrink-0 z-20 shadow-[0_-10px_30px_rgba(0,0,0,0.5)]">
          <FilmStrip />
        </div>
      )}
    </div>
  );
}

export default function EditorPage() {
  return (
    <Suspense fallback={<div className="h-screen w-screen bg-background flex items-center justify-center text-primary font-mono animate-pulse">LOADING MYTUBE61...</div>}>
      <EditorContent />
    </Suspense>
  );
}
