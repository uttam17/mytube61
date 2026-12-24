import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Responsible Drinking',
  description: 'Age notice and responsible drinking guidance for MyTube61 power hours.',
  alternates: { canonical: '/responsible-drinking' },
};

export default function ResponsibleDrinkingPage() {
  return (
    <LegalPage kicker="Age notice" title="Responsible Drinking">
      <p>
        MyTube61 is a player for 61-clip power hours. The format is often used as a drinking game: one clip, one sip or
        shot, repeated across the hour. That tradition is optional. You can play every hour with no alcohol at all.
      </p>
      <h2>Who can take part</h2>
      <p>
        If you choose to drink, you must be at least 21 years old, or the legal drinking age where you are, whichever is
        higher. Do not share alcohol with anyone under that age. Hosts are responsible for checking ages at in-person
        sessions.
      </p>
      <h2>Drink responsibly</h2>
      <p>
        A full power hour can mean dozens of drinks in about an hour. That pace is dangerous. If you drink, use a small
        pour, skip slots, alternate with water, and eat food. Never drink and drive, operate machinery, or swim. Stop if
        you feel impaired.
      </p>
      <h2>Play without alcohol</h2>
      <p>
        Every public hour on MyTube61 can be watched as a music or video session. Guest playback does not require a drink,
        an account, or participation in a drinking game.
      </p>
      <h2>Get help</h2>
      <p>
        If you or someone else needs help with alcohol use, contact local emergency services or a qualified health
        professional. In the United States, SAMHSA&apos;s National Helpline is 1-800-662-HELP (4357).
      </p>
    </LegalPage>
  );
}
