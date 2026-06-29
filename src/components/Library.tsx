'use client';

import { usePowerHourStore } from '@/store/usePowerHourStore';
import { X, Search, FolderHeart, Play, Trash2, Globe, Lock, Share2, Image as ImageIcon } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import { db, storage } from '@/lib/firebase';
import { collection, query, orderBy, onSnapshot, deleteDoc, doc, where, updateDoc, or } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { extractYouTubeVideoId } from '@/lib/utils';

interface SavedPowerHour {
  id: string;
  name: string;
  isPublic: boolean;
  userId: string;
  userDisplayName: string;
  clips: any[];
  createdAt: any;
  updatedAt?: any;
  thumbnailUrl?: string;
  status?: 'draft' | 'saved';
}

export function Library() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { isLibraryOpen, setLibraryOpen, loadPowerHour } = usePowerHourStore();
  const [savedItems, setSavedItems] = useState<SavedPowerHour[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'mine' | 'public'>(user ? 'mine' : 'public');
  const [isUploading, setIsUploading] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeIdRef = useRef<string | null>(null);

  // If user logs out while viewing "mine", switch to public
  useEffect(() => {
    if (!user && filterMode === 'mine') {
      setFilterMode('public');
    }
  }, [user, filterMode]);

  useEffect(() => {
    setLoading(true);
    let q;
    
    // Non-logged-in users can only see public power hours
    const effectiveMode = (!user && filterMode === 'mine') ? 'public' : filterMode;

    if (effectiveMode === 'mine' && user) {
      q = query(
        collection(db, 'powerhours'), 
        or(
          where('userId', '==', user.uid),
          where('collaborators', 'array-contains', user.uid),
          where('collaboratorEmails', 'array-contains', user.email)
        )
      );
    } else {
      q = query(
        collection(db, 'powerhours'), 
        where('isPublic', '==', true)
      );
    }
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as SavedPowerHour[];
      
      // Client-side filter: hide drafts from public catalog
      const visibleItems = effectiveMode === 'public' 
        ? items.filter(item => item.status !== 'draft')
        : items;

      setSavedItems(visibleItems);
      setLoading(false);
    }, (error) => {
      console.error("Firestore error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [filterMode, user]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm("Delete this PowerHour?")) {
      await deleteDoc(doc(db, 'powerhours', id));
    }
  };

  const handleShare = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const url = `${window.location.origin}/editor?id=${id}`;
    navigator.clipboard.writeText(url);
    alert("Share link copied to clipboard!");
  };

  const handleLoad = (item: SavedPowerHour) => {
    setLibraryOpen(false);
    router.push(`/editor?id=${item.id}`);
  };

  const handleUpdateThumbnail = async (id: string, file: File) => {
    if (!user) return;
    setIsUploading(id);
    try {
      const storageRef = ref(storage, `thumbnails/${user.uid}/ph_${id}_${Date.now()}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      await updateDoc(doc(db, 'powerhours', id), { thumbnailUrl: url });
    } catch (error) {
      console.error("Thumbnail upload failed:", error);
      alert("Upload failed. Make sure your Storage is set up.");
    } finally {
      setIsUploading(null);
    }
  };

  const getThumbnailUrl = (item: SavedPowerHour) => {
    if (item.thumbnailUrl) return item.thumbnailUrl;
    
    // Fallback to first clip youtube thumbnail
    if (item.clips && item.clips.length > 0) {
      const firstClip = item.clips.find(c => c.url);
      if (firstClip) {
        const videoId = extractYouTubeVideoId(firstClip.url);
        if (videoId) return `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
      }
    }
    
    return null; // or a default placeholder
  };

  const filteredItems = savedItems.filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col w-full font-sans">
      
      {/* Library Header */}
      <div className="h-14 bg-surface border-b border-surface-light flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-4">
          <div className="text-primary font-black text-xl italic tracking-tighter">LIBRARY</div>
          <div className="flex gap-2">
            <button 
              onClick={() => user && setFilterMode('mine')}
              disabled={!user}
              className={`text-xs font-mono px-3 py-1 rounded border transition-all ${
                filterMode === 'mine' 
                  ? 'bg-surface-dark text-primary border-primary shadow-[0_0_10px_rgba(255,90,0,0.2)]' 
                  : !user
                    ? 'bg-surface-dark text-text-muted/30 border-surface-light/30 cursor-not-allowed'
                    : 'bg-surface-dark text-text-muted border-surface-light hover:text-text-main'
              }`}
              title={!user ? 'Sign in to view your PowerHours' : ''}
            >
              MY POWERHOURS
            </button>
            <button 
              onClick={() => setFilterMode('public')}
              className={`text-xs font-mono px-3 py-1 rounded border transition-all ${
                filterMode === 'public' 
                  ? 'bg-surface-dark text-primary border-primary shadow-[0_0_10px_rgba(255,90,0,0.2)]' 
                  : 'bg-surface-dark text-text-muted border-surface-light hover:text-text-main'
              }`}
            >
              PUBLIC CATALOG
            </button>
          </div>
        </div>
        

      </div>

      {/* Library Content */}
      <div className="flex-1 flex flex-col p-6 overflow-hidden">
        
        {/* Search & Filter Bar */}
        <div className="bg-surface-dark border border-surface-light rounded-lg p-2 flex items-center gap-3 mb-6 shrink-0 focus-within:border-primary transition-colors">
          <Search size={18} className="text-text-muted ml-2" />
          <input 
            type="text" 
            placeholder="SEARCH POWERHOURS..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none outline-none text-sm font-mono w-full text-text-main placeholder-text-muted"
          />
        </div>

        {/* List of PowerHours */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
          {loading ? (
            <div className="flex items-center justify-center h-32 text-text-muted font-mono animate-pulse">
              LOADING LIBRARY...
            </div>
          ) : filteredItems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredItems.map((item) => (
                <div 
                  key={item.id} 
                  onClick={() => handleLoad(item)}
                  className="bg-surface border border-surface-light hover:border-primary rounded-lg group cursor-pointer transition-all hover:shadow-[0_0_20px_rgba(255,90,0,0.2)] relative overflow-hidden flex flex-col"
                >
                  {/* Thumbnail Section */}
                  <div className="h-40 bg-black relative overflow-hidden shrink-0">
                    {getThumbnailUrl(item) ? (
                      <img 
                        src={getThumbnailUrl(item)!} 
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-surface-dark text-surface-light">
                        <ImageIcon size={48} strokeWidth={1} />
                      </div>
                    )}
                    
                    {/* Action Bar Overlay */}
                    <div className="absolute top-2 right-2 flex items-center gap-1 z-10">
                      <button 
                        onClick={(e) => handleShare(e, item.id)}
                        className="bg-black/60 backdrop-blur-md p-1.5 rounded border border-white/10 text-white opacity-0 group-hover:opacity-100 transition-all hover:text-primary hover:border-primary"
                        title="Copy Share Link"
                      >
                        <Share2 size={14} />
                      </button>
                      
                      {(user?.uid === item.userId || (!user && item.userId === 'anonymous')) && (
                        <>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              activeIdRef.current = item.id;
                              fileInputRef.current?.click();
                            }}
                            disabled={isUploading === item.id}
                            className="bg-black/60 backdrop-blur-md p-1.5 rounded border border-white/10 text-white opacity-0 group-hover:opacity-100 transition-all hover:text-primary hover:border-primary disabled:opacity-50"
                            title="Update Thumbnail"
                          >
                            {isUploading === item.id ? <div className="w-3 h-3 border border-t-primary rounded-full animate-spin" /> : <ImageIcon size={14} />}
                          </button>
                          <button 
                            onClick={(e) => handleDelete(e, item.id)}
                            className="bg-black/60 backdrop-blur-md p-1.5 rounded border border-white/10 text-white opacity-0 group-hover:opacity-100 transition-all hover:text-red-500 hover:border-red-500"
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>

                    <div className="absolute bottom-2 left-2 flex items-center gap-1.5 z-10">
                      {item.status === 'draft' ? (
                        <div className="bg-yellow-500/80 text-black px-1.5 py-0.5 rounded text-[8px] font-black tracking-tighter">DRAFT</div>
                      ) : item.isPublic ? (
                        <div className="bg-green-500/80 text-black px-1.5 py-0.5 rounded text-[8px] font-black tracking-tighter">PUBLIC</div>
                      ) : (
                        <div className="bg-surface-light/80 text-text-main px-1.5 py-0.5 rounded text-[8px] font-black tracking-tighter">PRIVATE</div>
                      )}
                    </div>
                    
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent opacity-60" />
                  </div>

                  <div className="p-4 flex-1 flex flex-col gap-1">
                    <h3 className="font-black text-text-main group-hover:text-primary transition-colors truncate uppercase italic tracking-tight">{item.name}</h3>
                    
                    <div className="text-[10px] font-mono text-text-muted flex justify-between items-center">
                      <span>{item.clips.length} CLIPS // {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString() : 'RECENT'}</span>
                    </div>

                    {filterMode === 'public' && (
                      <div className="text-[9px] font-mono text-primary flex items-center gap-1 mt-1 border-t border-surface-light/30 pt-1">
                        <div className="w-1 h-1 bg-primary rounded-full" />
                        CREATOR: {item.userDisplayName?.toUpperCase() || 'ANONYMOUS'}
                      </div>
                    )}
                  </div>

                  <div className="px-4 pb-4">
                    <div 
                      className="w-full bg-surface-dark border border-surface-light group-hover:border-primary py-2 rounded font-mono text-xs font-bold flex items-center justify-center gap-2 hover:bg-primary hover:text-black transition-all shadow-lg"
                    >
                      <Play size={12} fill="currentColor" />
                      LOAD SESSION
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-12 bg-surface-dark/30 rounded-xl border-2 border-dashed border-surface-light">
              <FolderHeart size={48} className="text-surface-light mb-4" />
              <h2 className="text-2xl font-bold text-text-main mb-2">No PowerHours Found</h2>
              <p className="text-text-muted font-mono max-w-md italic">
                {searchQuery ? `NO MATCHES FOR "${searchQuery.toUpperCase()}"` : "START CREATING AND SAVE YOUR FIRST POWERHOUR TO SEE IT HERE!"}
              </p>
            </div>
          )}
        </div>

        {/* Hidden File Input */}
        <input 
          type="file" 
          ref={fileInputRef}
          className="hidden" 
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && activeIdRef.current) {
              handleUpdateThumbnail(activeIdRef.current, file);
            }
          }}
        />

      </div>
    </div>
  );
}
