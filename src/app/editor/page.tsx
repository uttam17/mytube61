'use client';

import { MainPlayer } from '@/components/MainPlayer';
import { ClipControlPanel } from '@/components/ClipControlPanel';
import { FilmStrip } from '@/components/FilmStrip';
import { Library } from '@/components/Library';
import { AuthMenu } from '@/components/AuthMenu';
import { usePowerHourStore } from '@/store/usePowerHourStore';

import { useState, useEffect, Suspense, useRef } from 'react';
import { db, storage } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, getDoc, doc, updateDoc, getDocs, query, where, onSnapshot, arrayUnion } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import Link from 'next/link';
import { Camera, Upload, Trash2, Image as ImageIcon, Users, X, Copy } from 'lucide-react';

function HomeContent() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { clips, setLibraryOpen, loadPowerHour, isFullscreen, lastLocalEditAt } = usePowerHourStore();
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [powerHourName, setPowerHourName] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [collaboratorEmails, setCollaboratorEmails] = useState<string[]>([]);
  const [isCollabModalOpen, setIsCollabModalOpen] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [collaboratorProfiles, setCollaboratorProfiles] = useState<Record<string, any>>({});
  const [inviteToken, setInviteToken] = useState<string>('');
  
  const searchParams = useSearchParams();
  const phId = searchParams.get('id');
  const lastSyncedAtRef = useRef<number>(0);

  // Real-time synchronization listener
  useEffect(() => {
    if (!phId) return;

    console.log("Setting up real-time listener for:", phId);
    const docRef = doc(db, 'powerhours', phId);
    
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      // Don't sync if the change was made locally (prevents loops and flickering)
      if (docSnap.metadata.hasPendingWrites) return;

      if (docSnap.exists()) {
        const data = docSnap.data();
        const serverUpdatedAt = data.updatedAt?.toMillis() || 0;

        // CRITICAL: If we edited locally VERY recently (within 5 seconds), 
        // ignore server updates to avoid overwriting current typing/pasting.
        // This gives auto-save time to push our changes first.
        const currentLastLocalEditAt = usePowerHourStore.getState().lastLocalEditAt;
        const isRecentlyEditedLocally = (Date.now() - currentLastLocalEditAt) < 5000;

        if (serverUpdatedAt > lastSyncedAtRef.current && !isRecentlyEditedLocally) {
          console.log("Syncing changes from collaborators...");
          loadPowerHour(data.clips);
          setPowerHourName(data.name || '');
          setThumbnailUrl(data.thumbnailUrl || '');
          setIsPublic(data.isPublic || false);
          setOwnerId(data.userId || null);
          setCollaborators(data.collaborators || []);
          setCollaboratorEmails(data.collaboratorEmails || []);
          setInviteToken(data.inviteToken || '');
          lastSyncedAtRef.current = serverUpdatedAt;
        }
      }
    });

    return () => unsubscribe();
  }, [phId, loadPowerHour]);

  // Handle auto-save for drafts (with sync-awareness)
  useEffect(() => {
    if (!phId || clips.every(c => c.url === '')) return;

    // Only auto-save if we have permission
    const isCollaborator = collaborators.includes(user?.uid || '') || collaboratorEmails.includes(user?.email || '');
    const canEdit = (user?.uid === ownerId) || (ownerId === 'anonymous') || isCollaborator;
    if (!canEdit) return;

    const autoSave = async () => {
      try {
        setIsSaving(true);
        const docRef = doc(db, 'powerhours', phId);
        await updateDoc(docRef, {
          clips: clips.filter(c => c.url !== ''),
          updatedAt: serverTimestamp(),
        });
        console.log("Draft auto-saved...");
      } catch (error) {
        console.error("Auto-save failed:", error);
      } finally {
        setIsSaving(false);
      }
    };

    const timeout = setTimeout(autoSave, 2000); // Debounce save
    return () => clearTimeout(timeout);
  }, [clips, phId, ownerId, collaborators, collaboratorEmails, user]);

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setIsUploading(true);
    try {
      const storageRef = ref(storage, `thumbnails/${user.uid}/ph_${Date.now()}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setThumbnailUrl(url);
    } catch (error) {
      console.error("Thumbnail upload failed:", error);
    } finally {
      setIsUploading(false);
    }
  };

  // Consume Invite Token
  useEffect(() => {
    const inviteParam = searchParams.get('invite');
    if (inviteParam && user && phId && ownerId && user.uid !== ownerId) {
      if (!collaborators.includes(user.uid)) {
        const docRef = doc(db, 'powerhours', phId);
        updateDoc(docRef, {
          collaborators: arrayUnion(user.uid),
          consumedToken: inviteParam
        }).then(() => {
           console.log("Successfully consumed invite token!");
        }).catch(err => {
           console.error("Failed to consume invite token:", err);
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
      const q = query(
        collection(db, 'users'),
        where('isProfilePublic', '==', true),
        // Simple client-side filter for now to avoid complex indexing
      );
      const snap = await getDocs(q);
      const results = snap.docs
        .map(d => ({ uid: d.id, ...d.data() }))
        .filter((u: any) => 
          u.displayName?.toLowerCase().includes(val.toLowerCase()) || 
          u.email?.toLowerCase().includes(val.toLowerCase())
        );
      setSearchResults(results);
    } catch (err) {
      console.error("User search failed:", err);
    } finally {
      setIsSearchingUsers(false);
    }
  };

  const addCollaborator = async (targetUser: any) => {
    if (collaborators.includes(targetUser.uid)) return;
    const newCollabs = [...collaborators, targetUser.uid];
    // If the user has an email, add it to the email list too to ensure multiple ways to match
    const newEmails = targetUser.email && !collaboratorEmails.includes(targetUser.email) 
      ? [...collaboratorEmails, targetUser.email] 
      : collaboratorEmails;
    
    setCollaborators(newCollabs);
    setCollaboratorEmails(newEmails);

    if (phId) {
      await updateDoc(doc(db, 'powerhours', phId), {
        collaborators: newCollabs,
        collaboratorEmails: newEmails
      });
    }
  };

  const addCollaboratorByEmail = async (email: string) => {
    if (!email.includes('@')) return;
    if (collaboratorEmails.includes(email)) return;
    
    const newEmails = [...collaboratorEmails, email];
    setCollaboratorEmails(newEmails);

    if (phId) {
      await updateDoc(doc(db, 'powerhours', phId), {
        collaboratorEmails: newEmails
      });
    }
    setUserSearchQuery('');
  };

  const removeCollaborator = async (uid: string) => {
    const newCollabs = collaborators.filter(id => id !== uid);
    setCollaborators(newCollabs);
    if (phId) {
      await updateDoc(doc(db, 'powerhours', phId), { collaborators: newCollabs });
    }
  };

  const removeCollaboratorEmail = async (email: string) => {
    const newEmails = collaboratorEmails.filter(e => e !== email);
    setCollaboratorEmails(newEmails);
    if (phId) {
      await updateDoc(doc(db, 'powerhours', phId), { collaboratorEmails: newEmails });
    }
  };

  useEffect(() => {
    const fetchCollabProfiles = async () => {
      const newProfiles: Record<string, any> = { ...collaboratorProfiles };
      let updated = false;

      for (const id of collaborators) {
        if (!newProfiles[id]) {
          const userDoc = await getDoc(doc(db, 'users', id));
          if (userDoc.exists()) {
            newProfiles[id] = userDoc.data();
            updated = true;
          }
        }
      }

      if (updated) {
        setCollaboratorProfiles(newProfiles);
      }
    };

    if (isCollabModalOpen && collaborators.length > 0) {
      fetchCollabProfiles();
    }
  }, [collaborators, isCollabModalOpen]);

  const handleSave = async () => {
    if (!powerHourName.trim()) return;
    setIsSaving(true);
    
    try {
      const generatedToken = inviteToken || Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      if (!inviteToken) setInviteToken(generatedToken);

      const data: any = {
        name: powerHourName,
        isPublic,
        status: 'saved',
        thumbnailUrl: thumbnailUrl,
        userId: user?.uid || 'anonymous',
        userDisplayName: user?.displayName || 'Guest',
        clips: clips.filter(c => c.url !== ''),
        collaborators: collaborators,
        collaboratorEmails: collaboratorEmails,
        inviteToken: generatedToken,
        updatedAt: serverTimestamp(),
      };

      const isCollaborator = collaborators.includes(user?.uid || '') || collaboratorEmails.includes(user?.email || '');
      const canEdit = !phId || (user?.uid === ownerId) || (ownerId === 'anonymous') || isCollaborator;

      if (phId && canEdit) {
        // If they are a collaborator but not the owner, we don't want to change the owner
        const updateData = { ...data };
        if (ownerId && ownerId !== 'anonymous' && user?.uid !== ownerId) {
          updateData.userId = ownerId; // Preserve original owner
        }
        await updateDoc(doc(db, 'powerhours', phId), updateData);
      } else {
        // Save as NEW PowerHour (Clone/Fork)
        const docRef = await addDoc(collection(db, 'powerhours'), {
          ...data,
          createdAt: serverTimestamp(),
        });
        router.push(`?id=${docRef.id}`);
      }
      
      console.log("Successfully saved PowerHour!");
      setIsSaveModalOpen(false);
      setPowerHourName('');
      setIsPublic(false);
      setThumbnailUrl('');
    } catch (error) {
      console.error("Error saving PowerHour:", error);
      alert("Failed to save. Check your connection or Firestore rules.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-background text-text-main overflow-hidden font-sans relative">
      
      {/* Save Modal */}
      {isSaveModalOpen && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 text-left">
          <div className="bg-surface-dark border border-primary rounded-lg p-8 max-w-xl w-full shadow-[0_0_50px_rgba(255,90,0,0.2)] flex flex-col gap-6">
            <h2 className="text-2xl font-black italic font-sans text-text-main tracking-tight uppercase">SAVE POWERHOUR</h2>
            
            <div className="flex flex-col md:flex-row gap-8">
              {/* Left Side: Thumbnail */}
              <div className="w-full md:w-48">
                 <div className="text-[10px] font-mono text-text-muted uppercase mb-2 tracking-widest">Thumbnail</div>
                 <div className="aspect-video bg-surface border border-surface-light rounded-lg overflow-hidden relative group">
                    {thumbnailUrl ? (
                      <img src={thumbnailUrl} className="w-full h-full object-cover" alt="Thumbnail" />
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

              {/* Right Side: Inputs */}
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
                disabled={!powerHourName.trim() || isSaving || isUploading}
                className="px-10 py-2.5 font-sans font-black text-xs bg-primary text-black rounded-full hover:bg-primary-hover transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(255,90,0,0.3)] uppercase italic"
              >
                {isSaving ? 'UPLOADING DATA...' : (!phId || user?.uid === ownerId || ownerId === 'anonymous' || collaborators.includes(user?.uid || '') || collaboratorEmails.includes(user?.email || '')) ? 'SAVE CHANGES' : 'FORK THIS SESSION'}
              </button>
            </div>
          </div>
        </div>
      )}
      
        {/* Collaboration Modal */}
      {isCollabModalOpen && (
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

            {/* Invite Link Section */}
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
                    alert("Link copied to clipboard!");
                  }}
                  className="bg-primary text-black px-4 py-2 rounded-xl font-bold text-xs hover:bg-primary-hover transition-all disabled:opacity-50"
                >
                  COPY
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

              {/* Search Results */}
              {searchResults.length > 0 && (
                <div className="bg-surface border border-surface-light rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                  {searchResults.map(u => (
                    <div key={u.uid} className="flex items-center justify-between p-3 hover:bg-surface-dark border-b border-surface-light last:border-0">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-surface-dark">
                          {u.photoURL && <img src={u.photoURL} className="w-full h-full object-cover" />}
                        </div>
                        <span className="text-sm font-bold uppercase italic">{u.displayName}</span>
                      </div>
                      <button 
                        onClick={() => addCollaborator(u)}
                        className="text-[10px] font-mono bg-primary/10 text-primary border border-primary/20 px-3 py-1 rounded-full hover:bg-primary hover:text-black transition-all"
                      >
                        ADD
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Manual Email Invite */}
              {userSearchQuery.includes('@') && !searchResults.some(u => u.email === userSearchQuery) && (
                <button 
                  onClick={() => addCollaboratorByEmail(userSearchQuery)}
                  className="w-full py-3 bg-surface-dark border border-dashed border-primary/30 rounded-xl text-xs font-mono text-primary hover:bg-primary/5 transition-all"
                >
                  INVITE PRIVATE USER: {userSearchQuery.toUpperCase()}
                </button>
              )}
            </div>

            {/* Current Collaborators */}
            <div className="flex flex-col gap-3">
              <h3 className="text-[10px] font-mono text-text-muted uppercase tracking-[0.3em]">Active Collaborators</h3>
              <div className="flex flex-wrap gap-2">
                {collaborators.length === 0 && collaboratorEmails.length === 0 && (
                  <div className="text-[9px] font-mono text-text-muted italic">NO COLLABORATORS ADDED YET.</div>
                )}
                {collaborators.map(id => {
                  const profile = collaboratorProfiles[id];
                  return (
                    <div key={id} className="flex items-center gap-2 bg-surface border border-surface-light px-3 py-2 rounded-xl">
                      <div className="w-6 h-6 rounded-full overflow-hidden bg-primary/20 flex items-center justify-center">
                        {profile?.photoURL ? (
                          <img src={profile.photoURL} className="w-full h-full object-cover" />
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
                {collaboratorEmails.map(email => (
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

      {/* Guest Overlay for Collaborator Links */}
      {!user && phId && (
        <div className="absolute inset-0 z-[100] bg-black/95 backdrop-blur-xl flex items-center justify-center p-6 text-center">
          <div className="max-w-md flex flex-col gap-8">
            <div className="flex flex-col gap-2">
              <h1 className="text-5xl font-black italic text-primary tracking-tighter leading-none">JOIN THE SESSION</h1>
              <p className="text-text-muted font-mono text-sm uppercase tracking-widest">Sign in to collaborate on this Power Hour</p>
            </div>
            <div className="bg-surface-dark border border-surface-light p-8 rounded-3xl shadow-2xl flex flex-col gap-6">
               <AuthMenu />
               <Link href="/" className="text-[10px] font-mono text-text-muted hover:text-white transition-colors uppercase tracking-widest">
                 Cancel and Return Home
               </Link>
            </div>
          </div>
        </div>
      )}
      {!isFullscreen && (
        <header className="h-14 bg-surface-dark border-b border-surface-light flex items-center px-4 md:px-6 shadow-md z-40 shrink-0">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-primary font-black text-xl md:text-2xl tracking-tighter italic cursor-pointer hover:scale-105 transition-transform">
              MyTube<span className="text-white">61</span>
            </Link>
            <div className="hidden lg:flex items-center gap-2 text-[10px] font-mono text-text-muted bg-surface px-2 py-1 rounded border border-surface-light">
              <div className={`w-1.5 h-1.5 rounded-full ${isSaving ? 'bg-primary animate-pulse' : 'bg-green-500'}`} />
              {isSaving ? 'SYNCING...' : 'UP TO DATE'}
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
            
            <button 
              onClick={() => setIsCollabModalOpen(true)}
              title="Manage Collaborators"
              className="text-text-muted hover:text-primary transition-colors flex items-center gap-2"
            >
              <Users size={18} />
              <span className="hidden lg:inline text-[10px] font-mono tracking-widest">COLLABORATE</span>
            </button>

            <button 
              onClick={() => setIsSaveModalOpen(true)}
              className="text-[10px] font-mono bg-surface border border-surface-light hover:border-primary px-2 md:px-3 py-1.5 rounded transition-all tracking-widest text-text-main"
            >
              {(!phId || user?.uid === ownerId || ownerId === 'anonymous' || collaborators.includes(user?.uid || '') || collaboratorEmails.includes(user?.email || '')) ? 'SAVE' : 'FORK'}
              <span className="hidden sm:inline"> POWERHOUR</span>
            </button>

            <div className="hidden xs:block h-6 w-[1px] bg-surface-light" />

            <AuthMenu />
          </div>
        </header>
      )}

      {/* Main Workspace */}
      <main className={`
        flex-1 flex flex-col gap-2 md:gap-4 overflow-y-auto md:overflow-hidden bg-[radial-gradient(ellipse_at_center,_var(--color-surface)_0%,_var(--color-background)_100%)]
        ${isFullscreen ? 'p-0' : 'p-2 md:p-4'}
      `}>
        
        {/* Top Section: Player */}
        <div className={`
          shrink-0 md:flex-1 flex justify-center
          ${isFullscreen ? 'w-full h-full' : 'min-h-[250px] md:min-h-0'}
        `}>
          <div className={`
            w-full h-full transition-all duration-300
            ${isFullscreen ? 'max-w-none' : 'max-w-5xl'}
          `}>
            <MainPlayer />
          </div>
        </div>

        {/* Middle Section: Controls */}
        {!isFullscreen && (
          <div className="shrink-0 max-w-5xl w-full mx-auto shadow-[0_10px_30px_rgba(0,0,0,0.5)] z-10 rounded-lg overflow-hidden border border-surface-light">
            <ClipControlPanel />
          </div>
        )}

      </main>

      {/* Bottom Section: Film Strip */}
      {!isFullscreen && (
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
      <HomeContent />
    </Suspense>
  );
}
