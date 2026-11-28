'use strict';

// Fictional sample data. All titles, theatres and people are invented for this demo.
const movies = [
  { slug: 'the-monsoon-cartographer', title: 'The Monsoon Cartographer', genre: ['Drama', 'Adventure'], language: 'Hindi', duration: 142, certificate: 'UA', releaseOffset: -9, palette: ['#0f3d3e', '#e8a33d', '#f4e9d8'],
    description: 'A retired surveyor sets out to map the path of the year\'s first monsoon cloud across the Western Ghats, and finds the village he left forty years ago still waiting for him.' },
  { slug: 'neon-paddy', title: 'Neon Paddy', genre: ['Comedy', 'Romance'], language: 'Malayalam', duration: 128, certificate: 'U', releaseOffset: -4, palette: ['#1b1446', '#ff5fa2', '#b6f36b'],
    description: 'Two rival farm-tech startups share one rice field and one stubborn grandmother. Only one of them can win the harvest festival app contest.' },
  { slug: 'orbit-of-small-things', title: 'Orbit of Small Things', genre: ['Sci-Fi', 'Family'], language: 'English', duration: 116, certificate: 'U', releaseOffset: -16, palette: ['#091a33', '#6ad1ff', '#fff3c4'],
    description: 'A twelve-year-old radio amateur picks up a signal from a satellite that should have burned up in 1998, and it asks her for help getting home.' },
  { slug: 'ledger-of-ash', title: 'Ledger of Ash', genre: ['Thriller', 'Mystery'], language: 'Hindi', duration: 131, certificate: 'UA13+', releaseOffset: -2, palette: ['#1a1a1a', '#d9472b', '#e7dfd2'],
    description: 'An auditor finds one wrong number in a burnt account book. Every person who could explain it has a reason to keep it burning.' },
  { slug: 'kite-season', title: 'Kite Season', genre: ['Family', 'Sports'], language: 'Marathi', duration: 109, certificate: 'U', releaseOffset: -21, palette: ['#ffcf3f', '#0b6e4f', '#fdf8ec'],
    description: 'A rooftop kite-flying team of misfits trains for the Makar Sankranti championship while their chawl is threatened with redevelopment.' },
  { slug: 'last-tram-to-howrah', title: 'Last Tram to Howrah', genre: ['Romance', 'Drama'], language: 'Bengali', duration: 124, certificate: 'UA', releaseOffset: -6, palette: ['#3b0d11', '#f2b880', '#fbe9d0'],
    description: 'On the night Kolkata\'s oldest tram line closes, a conductor and a passenger who has ridden it every evening for ten years finally speak.' },
  { slug: 'ironwood-run', title: 'Ironwood Run', genre: ['Action', 'Thriller'], language: 'Telugu', duration: 151, certificate: 'UA13+', releaseOffset: -1, palette: ['#14213d', '#fca311', '#e5e5e5'],
    description: 'A forest ranger has one night and one jeep to drive a witness through a reserve where every road has been closed by people who want her silent.' },
  { slug: 'paper-lanterns', title: 'Paper Lanterns', genre: ['Animation', 'Family'], language: 'English', duration: 98, certificate: 'U', releaseOffset: -12, palette: ['#2d1e5c', '#ff9f68', '#ffe8d6'],
    description: 'In a city lit only by paper lanterns, a lamplighter\'s apprentice must find the missing flame before the longest night of the year.' },
  { slug: 'saltwater-requiem', title: 'Saltwater Requiem', genre: ['Mystery', 'Drama'], language: 'Kannada', duration: 137, certificate: 'UA', releaseOffset: 12, palette: ['#06373f', '#8fd3c7', '#f7f3e8'],
    description: 'A marine biologist returns to the coastal town where her brother vanished, as the tide starts returning things the sea took years ago.' },
  { slug: 'quiet-engines', title: 'Quiet Engines', genre: ['Sci-Fi', 'Thriller'], language: 'English', duration: 119, certificate: 'UA13+', releaseOffset: 25, palette: ['#0d0d0d', '#7cf0c1', '#d8d8d8'],
    description: 'The first electric freight convoy to cross the Deccan in silence loses contact on its second night. One driver is still answering.' },
];

const theatres = [
  { seedKey: 'lumen-talkies', name: 'Lumen Talkies', city: 'Pune', address: '14 Lane 6, Koregaon Park, Pune 411001', phone: '+91 20 4000 1100', email: 'hello@lumen.example', seats: 120, amenities: ['Recliners', 'Wheelchair access', 'Food court'], status: 'approved' },
  { seedKey: 'marigold-cinema-hall', name: 'Marigold Cinema Hall', city: 'Bengaluru', address: '221 100 Feet Road, Indiranagar, Bengaluru 560038', phone: '+91 80 4000 2200', email: 'hello@marigold.example', seats: 96, amenities: ['Dolby Atmos', 'Parking'], status: 'approved' },
  { seedKey: 'harbourline-screens', name: 'Harbourline Screens', city: 'Mumbai', address: '3rd Floor, Mill Compound, Lower Parel, Mumbai 400013', phone: '+91 22 4000 3300', email: 'hello@harbourline.example', seats: 144, amenities: ['IMAX-style screen', 'Wheelchair access'], status: 'approved' },
  { seedKey: 'kesar-picture-palace', name: 'Kesar Picture Palace', city: 'Delhi', address: 'Block F, Connaught Place, New Delhi 110001', phone: '+91 11 4000 4400', email: 'hello@kesar.example', seats: 72, amenities: ['Heritage hall', 'Snacks'], status: 'approved' },
];

const pendingTheatre = { name: 'Northbank Screens', city: 'Kolkata', address: 'Sector V, Salt Lake, Kolkata 700091', phone: '+91 33 4000 5500', email: 'hello@northbank.example', amenities: ['Laser projection'] };

const slots = [
  { time: '10:15', name: 'Morning' },
  { time: '13:30', name: 'Matinee' },
  { time: '17:00', name: 'Evening' },
  { time: '20:45', name: 'Night' },
];

const demoUsers = [
  { demoRole: 'viewer', name: 'Demo Viewer', email: 'viewer@demo.reelbay.example', isAdmin: false },
  { demoRole: 'partner', name: 'Demo Theatre Partner', email: 'partner@demo.reelbay.example', isAdmin: false },
  { demoRole: 'admin', name: 'Demo Admin', email: 'admin@demo.reelbay.example', isAdmin: true },
  { demoRole: null, name: 'Sample Audience', email: 'audience@demo.reelbay.example', isAdmin: false },
];

module.exports = { movies, theatres, pendingTheatre, slots, demoUsers };
