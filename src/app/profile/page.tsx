'use client';

import { useAuthStore } from '@/store/useAuthStore';
import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState, Suspense } from 'react';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, collection, query, where, orderBy, getDocs, serverTimestamp } from 'firebase/firestore';
import { User, Shield, Globe, Lock, Camera, ArrowLeft, Play, LayoutGrid, Upload, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { extractYouTubeVideoId } from '@/lib/utils';
import { storage } from '@/lib/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  isProfilePublic: boolean;
  email?: string;
}

interface PowerHour {
  id: string;
  name: string;
  clips: any[];
  thumbnailUrl?: string;
  isPublic: boolean;
}

function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const profileId = searchParams.get('id');
  const { user: currentUser } = useAuthStore();
  
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [powerHours, setPowerHours] = useState<PowerHour[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhoto, setEditPhoto] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const isOwnProfile = !profileId || profileId === currentUser?.uid;
  const targetUid = profileId || currentUser?.uid;

  useEffect(() => {
    if (!targetUid) {
      if (!loading) setLoading(false);
      return;
    }

    const fetchProfile = async () => {
      setLoading(true);
      try {
        // Fetch User Info
        const userRef = doc(db, 'users', targetUid);
        const userSnap = await getDoc(userRef);
        
        if (userSnap.exists()) {
          const data = userSnap.data() as UserProfile;
          setProfile({ ...data, uid: targetUid });
          setEditName(data.displayName || '');
          setEditPhoto(data.photoURL || '');
          
          // Check if profile is private and not our own
          if (!data.isProfilePublic && !isOwnProfile) {
            setLoading(false);
            return;
          }

          // Fetch Public PowerHours for this user
          const q = query(
            collection(db, 'powerhours'),
            where('userId', '==', targetUid),
            where('isPublic', '==', true)
          );
          
          const phSnap = await getDocs(q);
          const phs = phSnap.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as PowerHour[];
          
          setPowerHours(phs);
        }
      } catch (error) {
        console.error("Error fetching profile:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [targetUid, isOwnProfile]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;

    setIsUpdating(true);
    try {
      const storageRef = ref(storage, `users/${currentUser.uid}/profile_${Date.now()}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      
      const userRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userRef, {
        photoURL: url,
        updatedAt: serverTimestamp(),
      });
      
      setProfile(prev => prev ? { ...prev, photoURL: url } : null);
      setEditPhoto(url);
    } catch (error) {
      console.error("Upload failed:", error);
      alert("Failed to upload image.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!currentUser) return;
    setIsUpdating(true);
    try {
      const userRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userRef, {
        displayName: editName,
        photoURL: editPhoto,
        updatedAt: serverTimestamp(),
      });
      setProfile(prev => prev ? { ...prev, displayName: editName, photoURL: editPhoto } : null);
      setIsEditing(false);
    } catch (error) {
      console.error("Update failed:", error);
      alert("Failed to update profile.");
    } finally {
      setIsUpdating(false);
    }
  };

  const togglePublic = async () => {
    if (!currentUser || !profile) return;
    const newVal = !profile.isProfilePublic;
    try {
      const userRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userRef, { isProfilePublic: newVal });
      setProfile({ ...profile, isProfilePublic: newVal });
    } catch (error) {
      console.error("Toggle failed:", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-primary font-mono animate-pulse uppercase tracking-[0.3em]">ACCESSING PROFILE...</div>
      </div>
    );
  }

  if (!profile && !isOwnProfile) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-10">
        <Shield size={64} className="text-surface-light mb-6 opacity-20" />
        <h1 className="text-4xl font-black italic mb-4">PROFILE NOT FOUND</h1>
        <Link href="/" className="text-primary font-mono text-sm underline decoration-primary/30">RETURN TO BASE</Link>
      </div>
    );
  }

  if (!currentUser && isOwnProfile) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-10 text-center">
        <Lock size={64} className="text-primary mb-6 animate-bounce" />
        <h1 className="text-4xl font-black italic mb-4">ACCESS DENIED</h1>
        <p className="text-text-muted font-mono mb-8 max-w-md uppercase text-xs tracking-widest">You must be logged in to access your secure profile vault.</p>
        <Link href="/" className="bg-primary text-black px-8 py-3 rounded-full font-black text-sm uppercase shadow-[0_0_20px_rgba(255,90,0,0.3)] hover:bg-primary-hover transition-all">RETURN HOME</Link>
      </div>
    );
  }

  if (profile && !profile.isProfilePublic && !isOwnProfile) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-10 text-center">
        <Lock size={64} className="text-red-500 mb-6" />
        <h1 className="text-4xl font-black italic mb-4">PRIVATE PROFILE</h1>
        <p className="text-text-muted font-mono mb-8 max-w-md uppercase text-xs tracking-widest">This user has chosen to keep their profile hidden from the grid.</p>
        <Link href="/community" className="text-primary font-mono text-sm underline decoration-primary/30">BACK TO COMMUNITY</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-text-main font-sans selection:bg-primary selection:text-black">
      {/* Header */}
      <header className="h-20 bg-surface-dark border-b border-surface-light flex items-center px-6 md:px-10 sticky top-0 z-50">
        <Link href="/" className="flex items-center gap-3 text-text-muted hover:text-primary transition-colors group">
          <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
          <span className="text-[10px] font-mono tracking-widest uppercase">RETURN</span>
        </Link>
        <div className="ml-auto flex items-center gap-6">
          <div className="text-right hidden sm:block">
            <div className="text-[10px] font-mono text-text-muted uppercase tracking-tighter">AUTHENTICATED AS</div>
            <div className="text-xs font-bold text-primary">{currentUser?.displayName?.toUpperCase()}</div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 md:p-12">
        {/* Hero Profile Section */}
        <div className="relative mb-16">
          <div className="flex flex-col md:flex-row items-center md:items-end gap-8 md:gap-12">
            {/* Photo */}
            <div className="relative group">
              <div className="w-32 h-32 md:w-48 md:h-48 rounded-2xl overflow-hidden border-2 border-surface-light bg-surface shadow-2xl relative">
                {profile?.photoURL ? (
                  <img src={profile.photoURL} alt={profile.displayName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-surface-dark text-text-muted">
                    <User size={64} strokeWidth={1} />
                  </div>
                )}
                {isOwnProfile && (
                  <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white cursor-pointer text-center p-4">
                    <Camera size={24} className="mb-2" />
                    <span className="text-[8px] font-mono uppercase tracking-widest">Upload Photo</span>
                    <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                  </label>
                )}
                {isUpdating && (
                  <div className="absolute inset-0 bg-black/80 flex items-center justify-center">
                    <div className="w-6 h-6 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
                  </div>
                )}
              </div>
              <div className="absolute -bottom-2 -right-2 bg-primary text-black p-2 rounded-lg shadow-xl">
                <Shield size={16} fill="black" />
              </div>
            </div>

            {/* Info */}
            <div className="flex-1 text-center md:text-left pt-4">
              <div className="flex flex-col md:flex-row md:items-center gap-4 mb-4">
                <h1 className="text-4xl md:text-6xl font-black italic tracking-tighter uppercase leading-none">
                  {profile?.displayName || 'ANONYMOUS'}
                </h1>
                {isOwnProfile && (
                  <button 
                    onClick={() => isEditing ? handleUpdateProfile() : setIsEditing(true)}
                    disabled={isUpdating}
                    className="self-center md:self-auto px-4 py-1.5 rounded-full border border-primary text-primary hover:bg-primary hover:text-black text-[10px] font-mono tracking-widest transition-all disabled:opacity-50"
                  >
                    {isUpdating ? 'SAVING...' : isEditing ? 'SAVE CHANGES' : 'EDIT PROFILE'}
                  </button>
                )}
              </div>
              
              <div className="flex items-center justify-center md:justify-start gap-6 text-[11px] font-mono tracking-widest text-text-muted uppercase">
                <div className="flex items-center gap-2">
                  <LayoutGrid size={14} className="text-primary" />
                  {powerHours.length} SESSIONS
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${profile?.isProfilePublic ? 'bg-green-500' : 'bg-red-500'}`} />
                  {profile?.isProfilePublic ? 'PUBLIC PROFILE' : 'PRIVATE PROFILE'}
                </div>
              </div>
            </div>

            {/* Privacy Toggle for Own Profile */}
            {isOwnProfile && (
              <div className="bg-surface-dark border border-surface-light p-6 rounded-2xl md:w-64">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[10px] font-mono text-text-muted uppercase tracking-widest">Visibility</span>
                  {profile?.isProfilePublic ? <Globe size={16} className="text-primary" /> : <Lock size={16} className="text-red-500" />}
                </div>
                <p className="text-[10px] text-text-muted font-mono leading-relaxed mb-4">
                  {profile?.isProfilePublic 
                    ? "YOUR PROFILE IS VISIBLE ON THE COMMUNITY GRID." 
                    : "ONLY YOU CAN SEE THIS PROFILE. HIDDEN FROM THE GRID."}
                </p>
                <button 
                  onClick={togglePublic}
                  className={`w-full py-2 rounded font-black text-[10px] tracking-[0.2em] uppercase transition-all ${
                    profile?.isProfilePublic 
                      ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500 hover:text-white' 
                      : 'bg-green-500/10 text-green-500 border border-green-500/20 hover:bg-green-500 hover:text-white'
                  }`}
                >
                  {profile?.isProfilePublic ? 'GO PRIVATE' : 'GO PUBLIC'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Edit Form Overlay */}
        {isEditing && isOwnProfile && (
          <div className="mb-12 p-8 bg-surface border border-primary/30 rounded-2xl animate-in fade-in slide-in-from-top-4">
            <h2 className="text-xl font-black italic mb-6 tracking-tight uppercase">Edit Your Identity</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-mono text-text-muted uppercase ml-2">Display Name</label>
                <input 
                  type="text" 
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="bg-surface-dark border border-surface-light rounded-xl p-4 text-sm font-mono focus:border-primary outline-none transition-all"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-mono text-text-muted uppercase ml-2">Profile Photo</label>
                <label className="bg-surface-dark border border-surface-light rounded-xl p-4 flex items-center justify-between cursor-pointer hover:border-primary transition-all">
                  <div className="flex items-center gap-3">
                    <Upload size={16} className="text-primary" />
                    <span className="text-xs font-mono text-text-muted">
                      {isUpdating ? 'UPLOADING...' : 'CHOOSE NEW PHOTO'}
                    </span>
                  </div>
                  <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                  {profile?.photoURL && (
                    <div className="w-8 h-8 rounded-lg overflow-hidden border border-surface-light">
                      <img src={profile.photoURL} className="w-full h-full object-cover" alt="" />
                    </div>
                  )}
                </label>
              </div>
            </div>
            <div className="mt-8 flex gap-4">
               <button 
                onClick={handleUpdateProfile}
                disabled={isUpdating}
                className="bg-primary text-black px-8 py-3 rounded-full font-black text-xs uppercase hover:scale-105 transition-all disabled:opacity-50"
              >
                {isUpdating ? 'UPDATING...' : 'CONFIRM CHANGES'}
              </button>
              <button 
                onClick={() => setIsEditing(false)}
                className="px-8 py-3 rounded-full font-black text-xs uppercase text-text-muted hover:text-text-main transition-all"
              >
                CANCEL
              </button>
            </div>
          </div>
        )}

        {/* Public PowerHours Grid */}
        <div className="space-y-8">
          <div className="flex items-center gap-4">
            <h2 className="text-3xl font-black italic tracking-tight uppercase">Public Sessions</h2>
            <div className="flex-1 h-[1px] bg-surface-light" />
          </div>

          {powerHours.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {powerHours.map((ph) => (
                <div key={ph.id} className="group relative bg-surface border border-surface-light rounded-xl overflow-hidden hover:border-primary transition-all hover:shadow-[0_0_30px_rgba(255,90,0,0.15)]">
                  <div className="h-40 bg-black overflow-hidden relative">
                    {ph.thumbnailUrl || (ph.clips?.[0]?.url) ? (
                      <img 
                        src={ph.thumbnailUrl || `https://img.youtube.com/vi/${extractYouTubeVideoId(ph.clips[0].url)}/mqdefault.jpg`} 
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                        alt=""
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-surface-dark">
                        <Play size={40} className="text-surface-light opacity-50" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 text-white">
                       <h3 className="text-sm font-black italic uppercase tracking-tight truncate w-full">{ph.name}</h3>
                       <div className="text-[8px] font-mono text-primary uppercase">{ph.clips.length} CLIPS // PUBLIC</div>
                    </div>
                  </div>
                  <div className="p-4 bg-surface flex justify-between items-center">
                    <Link 
                      href={`/editor?id=${ph.id}`}
                      className="text-[10px] font-mono font-bold tracking-widest text-text-muted hover:text-primary transition-colors flex items-center gap-2"
                    >
                      VIEW SESSION <Play size={10} fill="currentColor" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-20 text-center bg-surface-dark/30 rounded-3xl border-2 border-dashed border-surface-light">
              <div className="text-4xl mb-4 opacity-10 font-black italic">NO PUBLIC BROADCASTS</div>
              <p className="text-[10px] font-mono text-text-muted uppercase tracking-[0.3em]">This user has not shared any sessions with the public yet.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center text-primary font-mono animate-pulse uppercase tracking-widest">LOADING PROFILE...</div>}>
      <ProfileContent />
    </Suspense>
  );
}
