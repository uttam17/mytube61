'use client';

import { useAuthStore } from '@/store/useAuthStore';
import { LogIn, LogOut, User as UserIcon, ChevronDown } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { SafeImage } from '@/components/SafeImage';

export function AuthMenu() {
  const { user, loading, login, logout } = useAuthStore();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (loading) return <div className="w-8 h-8 rounded-full bg-surface-light animate-pulse" />;

  if (!user) {
    return (
      <button 
        onClick={() => {
          login().catch((error) => {
            console.error('Google sign-in failed:', error);
          });
        }}
        className="flex items-center gap-2 bg-primary text-black px-4 py-1.5 rounded-full font-bold text-xs hover:bg-primary-hover transition-all shadow-[0_0_15px_rgba(255,90,0,0.2)]"
      >
        <LogIn size={14} />
        LOGIN
      </button>
    );
  }

  return (
    <div className="relative" ref={menuRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-surface hover:bg-surface-light p-1 pr-3 rounded-full border border-surface-light transition-all group"
      >
        {user.photoURL ? (
          <div className="relative w-7 h-7 rounded-full overflow-hidden border border-primary/50">
            <SafeImage src={user.photoURL} alt="Profile" className="object-cover" sizes="28px" />
          </div>
        ) : (
          <div className="w-7 h-7 rounded-full bg-surface-dark flex items-center justify-center border border-primary/50">
            <UserIcon size={14} className="text-primary" />
          </div>
        )}
        <div className="flex flex-col items-start leading-none">
          <span className="text-[10px] font-bold text-text-main group-hover:text-primary transition-colors truncate max-w-[80px]">
            {user.displayName?.toUpperCase().split(' ')[0]}
          </span>
          <span className="text-[8px] text-text-muted">PRO MEMBER</span>
        </div>
        <ChevronDown size={12} className={`text-text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-surface-dark border border-surface-light rounded-lg shadow-2xl z-[100] overflow-hidden py-1 animate-in fade-in slide-in-from-top-1">
          <div className="px-4 py-3 border-b border-surface-light">
            <p className="text-xs font-bold text-text-main truncate">{user.displayName}</p>
            <p className="text-[10px] text-text-muted truncate">{user.email}</p>
          </div>
          
          <Link 
            href="/profile"
            onClick={() => setIsOpen(false)}
            className="w-full text-left px-4 py-2 text-xs text-text-main hover:bg-surface transition-colors flex items-center gap-3"
          >
            <UserIcon size={14} className="text-primary" />
            MY PROFILE
          </Link>
          
          <button 
            onClick={() => {
              logout();
              setIsOpen(false);
            }}
            className="w-full text-left px-4 py-2 text-xs text-red-500 hover:bg-red-500/10 transition-colors flex items-center gap-3"
          >
            <LogOut size={14} />
            SIGN OUT
          </button>
        </div>
      )}
    </div>
  );
}
