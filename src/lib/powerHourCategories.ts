export interface PowerHourCategory {
  slug: string;
  name: string;
  shortName: string;
  title: string;
  description: string;
  intro: string;
}

export const POWER_HOUR_CATEGORIES: PowerHourCategory[] = [
  {
    slug: '90s',
    name: '90s Power Hours',
    shortName: '90s',
    title: '90s Power Hours',
    description: 'Play curated 90s YouTube power hours with 61 verified clips, tracklists, and guest playback on MyTube61.',
    intro: 'TRL hooks, golden-age rap, and 90s radio videos packed into ready-to-play 61-clip hours.',
  },
  {
    slug: '2000s',
    name: '2000s Power Hours',
    shortName: '2000s',
    title: '2000s Power Hours',
    description: 'Browse 2000s power hours with verified YouTube clips, from Y2K pop to club rap and rock radio.',
    intro: 'Y2K pop, ringtone rap, and 2000s rock videos curated into full MyTube61 hours.',
  },
  {
    slug: '2010s',
    name: '2010s Power Hours',
    shortName: '2010s',
    title: '2010s Power Hours',
    description: 'Find 2010s power hours with streaming-era pop, hip-hop, and festival videos you can play as a guest.',
    intro: 'Streaming-era pop, rap, and festival videos arranged as 61-clip 2010s hours.',
  },
  {
    slug: '80s',
    name: '80s Power Hours',
    shortName: '80s',
    title: '80s Power Hours',
    description: 'Play 80s power hours of MTV anthems, synth-pop, and arena rock with verified YouTube clips.',
    intro: 'Neon synths, MTV staples, and arena-rock videos for a full 80s power hour.',
  },
  {
    slug: 'hip-hop',
    name: 'Hip-Hop Power Hours',
    shortName: 'Hip-Hop',
    title: 'Hip-Hop Power Hours',
    description: 'Browse hip-hop power hours spanning 90s classics through 2010s rap, with real titles and thumbnails.',
    intro: 'Cross-decade hip-hop videos curated for loud rooms, pregaming, and aux-cord debates.',
  },
  {
    slug: 'pop',
    name: 'Pop Power Hours',
    shortName: 'Pop',
    title: 'Pop Power Hours',
    description: 'Play pop power hours of singalong YouTube videos from the 90s, 2000s, and 2010s.',
    intro: 'Chorus-first pop videos that a whole room can shout along to for 61 minutes.',
  },
  {
    slug: 'rock',
    name: 'Rock & Pop-Punk Power Hours',
    shortName: 'Rock',
    title: 'Rock and Pop-Punk Power Hours',
    description: 'Find rock and pop-punk power hours with verified YouTube clips, tracklists, and guest playback.',
    intro: 'Power chords, pop-punk hooks, and alt-rock videos built into ready-to-play hours.',
  },
  {
    slug: 'country',
    name: 'Country Power Hours',
    shortName: 'Country',
    title: 'Country Power Hours',
    description: 'Play country power hours of tailgate hits and singalong videos on MyTube61.',
    intro: 'Country radio hits and tailgate videos for a full hour of singalongs.',
  },
  {
    slug: 'edm',
    name: 'EDM & Festival Power Hours',
    shortName: 'EDM',
    title: 'EDM and Festival Power Hours',
    description: 'Browse EDM and festival power hours with verified dance videos and 61-clip playback.',
    intro: 'Festival drops, rave classics, and dance videos for a high-energy hour.',
  },
  {
    slug: 'party-classics',
    name: 'Party Classic Power Hours',
    shortName: 'Party Classics',
    title: 'Party Classic Power Hours',
    description: 'Play party classic power hours: karaoke staples, pregaming videos, and throwback crowd-pleasers.',
    intro: 'The videos people expect when someone says power hour: karaoke, pregame, and throwbacks.',
  },
];

export const POWER_HOUR_FILTER_CHIPS = [
  { slug: 'all', label: 'All', href: '/power-hours' },
  { slug: '80s', label: '80s', href: '/power-hours/80s' },
  { slug: '90s', label: '90s', href: '/power-hours/90s' },
  { slug: '2000s', label: '2000s', href: '/power-hours/2000s' },
  { slug: '2010s', label: '2010s', href: '/power-hours/2010s' },
  { slug: 'hip-hop', label: 'Hip-Hop', href: '/power-hours/hip-hop' },
  { slug: 'pop', label: 'Pop', href: '/power-hours/pop' },
  { slug: 'rock', label: 'Rock', href: '/power-hours/rock' },
  { slug: 'country', label: 'Country', href: '/power-hours/country' },
  { slug: 'edm', label: 'EDM', href: '/power-hours/edm' },
  { slug: 'party-classics', label: 'Party Classics', href: '/power-hours/party-classics' },
] as const;

export function powerHourChipHref(slug: string): string {
  return slug === 'all' ? '/power-hours' : `/power-hours/${slug}`;
}

export const COMMUNITY_FILTERS = [
  { slug: 'all', label: 'All' },
  { slug: '80s', label: '80s' },
  { slug: '90s', label: '90s' },
  { slug: '2000s', label: '2000s' },
  { slug: '2010s', label: '2010s' },
  { slug: 'hip-hop', label: 'Hip-Hop' },
  { slug: 'pop', label: 'Pop' },
  { slug: 'rock', label: 'Rock' },
  { slug: 'country', label: 'Country' },
  { slug: 'edm', label: 'EDM' },
  { slug: 'party-classics', label: 'Party Classics' },
  { slug: 'pregame', label: 'Pregame' },
  { slug: 'throwbacks', label: 'Throwbacks' },
  { slug: 'indie-alt', label: 'Indie/Alt' },
  { slug: 'rnb-soul', label: 'R&B/Soul' },
] as const;

export const VALID_CATEGORY_SLUGS = new Set([
  ...POWER_HOUR_CATEGORIES.map((category) => category.slug),
  'pregame',
  'throwbacks',
  'indie-alt',
  'rnb-soul',
]);

export function getPowerHourCategory(slug: string): PowerHourCategory | undefined {
  return POWER_HOUR_CATEGORIES.find((category) => category.slug === slug);
}

export function isPowerHourCategorySlug(slug: string): boolean {
  return POWER_HOUR_CATEGORIES.some((category) => category.slug === slug);
}
