import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Terms of Use',
  description: 'Terms of use for MyTube61, including YouTube embeds, Google sign-in, and user-generated power hours.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <LegalPage kicker="Legal" title="Terms of Use">
      <p>Last updated: December 24, 2026</p>
      <p>
        These terms govern your use of MyTube61, a web app for building, sharing, and playing YouTube-based power hours.
        By using the site you agree to these terms.
      </p>
      <h2>The service</h2>
      <p>
        MyTube61 lets people assemble timed playlists of YouTube clips, save those playlists, and play them back in the
        editor. Public hours can be opened from the catalog or a share link. Playback uses YouTube embeds. We do not host
        the video files themselves.
      </p>
      <h2>Accounts</h2>
      <p>
        Creating, saving, or collaborating on a power hour requires Google sign-in. During the current beta, sign-in is
        limited to invited testers. Guests can still watch public hours without an account. You are responsible for
        activity on your account and for keeping your Google login secure.
      </p>
      <h2>User-generated playlists</h2>
      <p>
        You keep ownership of the playlists you create. If you mark a power hour public, you grant MyTube61 permission to
        display its title, creator name, cover art, clip list, and playback links on the public catalog, hour pages, and
        community surfaces. Do not upload unlawful, infringing, or abusive material. We may hide or remove public hours
        that violate these terms or applicable law.
      </p>
      <h2>YouTube and third parties</h2>
      <p>
        Clips play through YouTube. Your use of embedded videos is also subject to YouTube&apos;s terms and Google&apos;s
        policies. Google sign-in is provided by Google. We are not responsible for third-party sites, videos, or outages.
      </p>
      <h2>Age and alcohol</h2>
      <p>
        Power hours are a drinking-game format. MyTube61 is intended for adults who are 21 or older, or who meet the legal
        drinking age where they live, whichever is higher. If you drink, do so responsibly. See the{' '}
        <a href="/responsible-drinking" className="text-primary hover:underline">Responsible Drinking</a> notice.
      </p>
      <h2>Acceptable use</h2>
      <p>
        Do not attempt to break the service, scrape private data, impersonate others, or use MyTube61 to harass people.
        Do not interfere with playback, hosting, or other users&apos; sessions.
      </p>
      <h2>Disclaimer</h2>
      <p>
        The service is provided as-is. Playback depends on YouTube availability, network conditions, and clip settings.
        We do not guarantee uninterrupted access or that every shared hour will remain public.
      </p>
      <h2>Contact</h2>
      <p>
        Questions about these terms can be sent to the operator of mytube-61-pro.web.app.
      </p>
    </LegalPage>
  );
}
