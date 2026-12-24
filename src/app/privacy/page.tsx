import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How MyTube61 handles Google sign-in, public profiles, playlists, and optional analytics.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <LegalPage kicker="Legal" title="Privacy Policy">
      <p>Last updated: December 24, 2026</p>
      <p>
        This policy explains what MyTube61 collects, why we collect it, and the choices you have. The app runs on
        Firebase and Google sign-in.
      </p>
      <h2>Information we collect</h2>
      <p>
        If you sign in with Google, we receive your Google account identifier, display name, profile photo, and email
        address. Email is used for account operations and collaborator invites. Public profile fields such as display
        name and photo may appear on the community grid if you leave your profile public.
      </p>
      <p>
        Power hours you save include the title, clip URLs, timestamps, visibility, and creator display name. Public hours
        can be read by anyone with the link or catalog access. Private hours and invite details are limited to the owner
        and collaborators.
      </p>
      <h2>YouTube embeds</h2>
      <p>
        When you play a clip, the YouTube player loads from Google. YouTube may collect playback and device information
        under its own privacy policy. MyTube61 does not receive the underlying video files.
      </p>
      <h2>Analytics and feature flags</h2>
      <p>
        We use Firebase Analytics (Google Analytics 4) and Firebase Remote Config when those products are configured for
        this project. Analytics events cover page views and product funnel steps such as opening, playing, sharing, or
        saving a power hour. If a measurement ID is not configured, analytics stays off. Remote Config is used only to
        read feature flags and falls back to local defaults if it is unavailable.
      </p>
      <h2>Cookies and local storage</h2>
      <p>
        Firebase Auth stores a session so you stay signed in. The public catalog may be cached in memory and
        sessionStorage so returning to the home page is faster. You can clear site data in your browser at any time.
      </p>
      <h2>How we use information</h2>
      <p>
        We use account and playlist data to operate MyTube61: sign-in, saving hours, sharing, guest playback of public
        hours, and abuse prevention. We do not sell personal information.
      </p>
      <h2>Sharing</h2>
      <p>
        Public hours and public profiles are visible to other visitors. Collaborators you invite can access the hours you
        share with them. Service providers such as Google Firebase process data on our behalf to host the app.
      </p>
      <h2>Your choices</h2>
      <p>
        You can keep a profile private, keep hours private, sign out, or ask us to delete account data. Guest visitors
        can browse and play public hours without creating an account.
      </p>
      <h2>Children</h2>
      <p>
        MyTube61 is not directed at children. The drinking-game format is for adults of legal drinking age.
      </p>
      <h2>Contact</h2>
      <p>
        Privacy questions can be sent to the operator of mytube-61-pro.web.app.
      </p>
    </LegalPage>
  );
}
