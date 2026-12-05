// Sample data for demo mode and for an empty live database. Every id starts with "m-",
// so writes against these records stay in memory and never reach Supabase.
import type { Achievement, Alumnus, AppNotification, CampusEvent, LeaderRow, Post, Profile, Team, TeamMessage } from './types';

const p = (id: string, full_name: string, usn: string, branch: string, join: number, skills: string[], bio = ''): Profile => ({
  id, role: 'student', full_name, usn, branch_code: branch, join_year: join, graduation_year: join + 4, is_alumni: false,
  avatar_url: null, bio, skills, github_url: null, linkedin_url: null, current_job: null, current_company: null,
});

export const me: Profile = {
  ...p('m-me', 'Ananya Rao', '3BR23AI045', 'AI', 2023, ['React Native', 'Python', 'UI design'],
    'Third-year AI & ML student. I build mobile apps and love hackathons.'),
  github_url: 'https://github.com/', linkedin_url: 'https://www.linkedin.com/',
};

export const students: Profile[] = [
  me,
  p('m-s1', 'Rahul Verma', '3BR22CS012', 'CS', 2022, ['Go', 'Kubernetes', 'ML'], 'Backend and infra. Two-time national hackathon winner.'),
  p('m-s2', 'Priya Nair', '3BR23AI007', 'AI', 2023, ['PyTorch', 'NLP'], 'NLP researcher in the making.'),
  p('m-s3', 'Karthik S', '3BR22EC031', 'EC', 2022, ['Embedded C', 'IoT', 'Athletics'], 'Electronics and 400 m sprints.'),
  p('m-s4', 'Meghana P', '3BR24CD018', 'CD', 2024, ['Data viz', 'SQL'], 'Data science and chess.'),
  p('m-s5', 'Vikram Reddy', '3BR24ME022', 'ME', 2024, ['CAD', 'Football'], 'Mechanical, plays left wing for BITM.'),
  p('m-s6', 'Sneha Kulkarni', '3BR25AI003', 'AI', 2025, ['Flutter', 'Figma'], 'First year, first hackathon done.'),
  p('m-s7', 'Arjun Patil', '3BR25CS040', 'CS', 2025, ['Java', 'Badminton'], ''),
];

const row = (s: Profile, group: 'junior' | 'senior', cgpa: number, hack: number, sports: number, overall: number,
  ranks: [number | null, number | null, number | null, number]): LeaderRow => ({
  student_id: s.id, full_name: s.full_name, usn: s.usn!, avatar_url: null, branch_code: s.branch_code!, group,
  academic_cgpa: cgpa, hackathon_points: hack, sports_points: sports, overall_score: overall,
  academic_rank: ranks[0], hackathon_rank: ranks[1], sports_rank: ranks[2], overall_rank: ranks[3],
});
const [m0, s1, s2, s3, s4, s5, s6, s7] = students;
export const leaderboard: LeaderRow[] = [
  row(s1, 'senior', 9.1, 120, 0, 92, [2, 1, null, 1]),
  row(m0, 'senior', 9.4, 85, 10, 88, [1, 2, 4, 2]),
  row(s2, 'senior', 8.9, 60, 0, 74, [3, 3, null, 3]),
  row(s3, 'senior', 7.8, 0, 95, 69, [4, null, 1, 4]),
  row(s4, 'junior', 9.0, 40, 0, 71, [1, 1, null, 1]),
  row(s5, 'junior', 7.6, 0, 70, 58, [3, null, 1, 2]),
  row(s6, 'junior', 8.7, 25, 0, 52, [2, 2, null, 3]),
  row(s7, 'junior', 7.2, 0, 30, 33, [4, null, 2, 4]),
];

export const achievements: Achievement[] = [
  { id: 'm-a1', student_id: 'm-me', pillar: 'hackathon', event_name: 'Smart India Hackathon 2026', event_date: '2026-09-14', level: 'national', result: 'second', cgpa: null, points: 60, status: 'verified' },
  { id: 'm-a2', student_id: 'm-me', pillar: 'academic', event_name: 'Semester 5 CGPA', event_date: '2026-07-30', level: null, result: null, cgpa: 9.4, points: null, status: 'verified' },
  { id: 'm-a3', student_id: 'm-me', pillar: 'hackathon', event_name: 'HackBITM 3.0', event_date: '2026-03-02', level: 'college', result: 'first', cgpa: null, points: 25, status: 'verified' },
  { id: 'm-a4', student_id: 'm-me', pillar: 'sports', event_name: 'VTU Inter-college Chess', event_date: '2026-11-20', level: 'state', result: 'participation', cgpa: null, points: null, status: 'pending' },
  { id: 'm-a5', student_id: 'm-s1', pillar: 'hackathon', event_name: 'Smart India Hackathon 2026', event_date: '2026-09-14', level: 'national', result: 'first', cgpa: null, points: 80, status: 'verified' },
  { id: 'm-a6', student_id: 'm-s1', pillar: 'academic', event_name: 'Semester 5 CGPA', event_date: '2026-07-30', level: null, result: null, cgpa: 9.1, points: null, status: 'verified' },
];

// shortcut: CC0 sample clips from MDN stand in for real feed-media uploads until the department posts videos.
const SAMPLE_VIDEO = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
const SAMPLE_VIDEO_2 = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.webm';

export const posts: Post[] = [
  { id: 'm-p1', author_name: 'AI & ML Department', is_pinned: true, created_at: '2026-12-03T10:00:00Z', likes: 128, liked: false,
    body: 'Team Byte Benders from AI & ML took 2nd place nationally at Smart India Hackathon 2026. Proud of you all!',
    media: [{ type: 'image', path: 'sih', caption: 'Smart India Hackathon 2026 · Finals' }],
    tags: [{ id: 'm-me', full_name: 'Ananya Rao' }, { id: 'm-s2', full_name: 'Priya Nair' }],
    comments: [{ id: 'm-c1', author: 'Rahul Verma', body: 'Huge! Congrats team 🎉', created_at: '2026-12-03T11:00:00Z' }] },
  { id: 'm-p2', author_name: 'Sports Committee', is_pinned: false, created_at: '2026-12-01T16:30:00Z', likes: 86, liked: false,
    body: 'Karthik S wins gold in the 400 m at the VTU state athletics meet. Watch the final stretch.',
    media: [{ type: 'video', path: 'sprint', url: SAMPLE_VIDEO, duration: 5 }],
    tags: [{ id: 'm-s3', full_name: 'Karthik S' }], comments: [] },
  { id: 'm-p3', author_name: 'Placement Cell', is_pinned: false, created_at: '2026-11-28T09:15:00Z', likes: 54, liked: true,
    body: 'Highlights from HackBITM 3.0: 42 teams, 24 hours, one campus.',
    media: [{ type: 'image', path: 'h1', caption: 'Opening ceremony' }, { type: 'image', path: 'h2', caption: 'Mentor round' }],
    tags: [], comments: [] },
  { id: 'm-p4', author_name: 'Sports Committee', is_pinned: false, created_at: '2026-11-25T18:00:00Z', likes: 41, liked: false,
    body: 'BITM football team qualifies for the VTU zonal finals.',
    media: [{ type: 'video', path: 'football', url: SAMPLE_VIDEO_2, duration: 5 }],
    tags: [{ id: 'm-s5', full_name: 'Vikram Reddy' }], comments: [] },
];

export const events: CampusEvent[] = [
  { id: 'm-e1', title: 'Karnataka State Hackathon 2027', type: 'hackathon', mode: 'offline', location: 'Bengaluru', state: 'Karnataka',
    start_date: '2027-01-18', end_date: '2027-01-19', registration_deadline: '2026-12-28', url: 'https://example.org/ksh',
    description: '36-hour hackathon on GovTech and smart cities. Teams of 2–4.', is_past: false, interested_count: 48, interested: false },
  { id: 'm-e2', title: 'Global AI Build Challenge', type: 'hackathon', mode: 'online', location: null, state: null,
    start_date: '2027-01-05', end_date: '2027-01-12', registration_deadline: '2026-12-20', url: 'https://example.org/ai',
    description: 'Build an AI-powered tool for education in one week.', is_past: false, interested_count: 112, interested: true },
  { id: 'm-e3', title: 'VTU Inter-zonal Athletics', type: 'sports', mode: 'offline', location: 'Belagavi', state: 'Karnataka',
    start_date: '2027-02-02', end_date: '2027-02-04', registration_deadline: '2027-01-15', url: 'https://example.org/vtu',
    description: 'Track and field events for all VTU colleges.', is_past: false, interested_count: 23, interested: false },
  { id: 'm-e4', title: 'National Chess Open (Students)', type: 'sports', mode: 'offline', location: 'Hyderabad', state: 'Telangana',
    start_date: '2027-01-24', end_date: null, registration_deadline: '2027-01-10', url: 'https://example.org/chess',
    description: 'Rapid and blitz categories, student rating section.', is_past: false, interested_count: 9, interested: false },
  { id: 'm-e5', title: 'Smart India Hackathon 2026', type: 'hackathon', mode: 'offline', location: 'New Delhi', state: 'Delhi',
    start_date: '2026-09-13', end_date: '2026-09-14', registration_deadline: '2026-08-10', url: 'https://example.org/sih',
    description: 'National finals.', is_past: true, interested_count: 210, interested: false },
];

const mem = (s: Profile, owner = false) => ({ user_id: s.id, is_owner: owner, full_name: s.full_name, avatar_url: null, skills: s.skills });
export const teams: Team[] = [
  { id: 'm-t1', owner_id: 'm-s1', title: 'Byte Benders', description: 'Building a civic-issue reporting app with on-device ML. Need a designer and a mobile dev.',
    skills_needed: ['React Native', 'Figma'], max_members: 4, apply_by: '2026-12-26', status: 'open',
    event_title: 'Karnataka State Hackathon 2027', event_type: 'hackathon', members: [mem(s1, true), mem(s2)], requested: false },
  { id: 'm-t2', owner_id: 'm-me', title: 'Neural Ninjas', description: 'Education copilot for the Global AI Build Challenge.',
    skills_needed: ['PyTorch', 'Backend'], max_members: 4, apply_by: '2026-12-18', status: 'open',
    event_title: 'Global AI Build Challenge', event_type: 'hackathon', members: [mem(m0, true), mem(s6), mem(s4)], requested: false },
  { id: 'm-t3', owner_id: 'm-s3', title: 'BITM Relay 4x400', description: 'Relay squad for the inter-zonal meet.',
    skills_needed: ['Athletics'], max_members: 4, apply_by: '2027-01-12', status: 'full',
    event_title: 'VTU Inter-zonal Athletics', event_type: 'sports', members: [mem(s3, true), mem(s5), mem(s7), mem(s6)], requested: false },
];

export const messages: TeamMessage[] = [
  { id: 'm-m1', team_id: 'm-t2', sender_id: 'm-s6', sender_name: 'Sneha Kulkarni', body: 'I pushed the first Figma screens. Can you review?', created_at: '2026-12-04T15:02:00Z' },
  { id: 'm-m2', team_id: 'm-t2', sender_id: 'm-me', sender_name: 'Ananya Rao', body: 'Looks great. Let’s lock the flow tonight.', created_at: '2026-12-04T15:10:00Z' },
  { id: 'm-m3', team_id: 'm-t2', sender_id: 'm-s4', sender_name: 'Meghana P', body: 'Dataset is cleaned and ready for the model.', created_at: '2026-12-04T16:45:00Z' },
];

export const notifications: AppNotification[] = [
  { id: 'm-n1', type: 'achievement_verified', title: 'Achievement verified', body: 'Smart India Hackathon 2026 earned you 60 points.', link: '/me', is_read: false, created_at: '2026-12-04T09:00:00Z' },
  { id: 'm-n2', type: 'join_request', title: 'New join request', body: 'Meghana P wants to join Neural Ninjas.', link: '/teams/m-t2', is_read: false, created_at: '2026-12-03T18:20:00Z' },
  { id: 'm-n3', type: 'featured', title: 'You were featured! 🎉', body: 'The AI & ML Department tagged you in a post.', link: '/feed/m-p1', is_read: false, created_at: '2026-12-03T10:05:00Z' },
  { id: 'm-n4', type: 'events_found', title: 'New events near you', body: 'Karnataka State Hackathon 2027 is open for registration.', link: '/events', is_read: true, created_at: '2026-12-01T06:00:00Z' },
  { id: 'm-n5', type: 'mentorship_accepted', title: 'Mentorship accepted', body: 'Deepak Shetty accepted your mentorship request.', link: '/alumni/m-al1', is_read: true, created_at: '2026-11-29T12:00:00Z' },
];

export const alumni: Alumnus[] = [
  { id: 'm-al1', full_name: 'Deepak Shetty', avatar_url: null, branch_code: 'CS', branch_name: 'Computer Science', batch: 2024,
    current_job: 'Software Engineer', current_company: 'Google', linkedin_url: 'https://www.linkedin.com/', pillars: ['hackathon', 'academic'],
    bio: 'Won Smart India Hackathon twice. Happy to mentor juniors on hackathons and interview prep.',
    top_achievements: [
      { id: 'm-x1', pillar: 'hackathon', event_name: 'Smart India Hackathon 2023', event_date: '2023-12-20', level: 'national', result: 'first', cgpa: null, points: 80 },
      { id: 'm-x2', pillar: 'academic', event_name: 'Final CGPA', event_date: '2024-07-30', level: null, result: null, cgpa: 9.6, points: null }] },
  { id: 'm-al2', full_name: 'Lakshmi Iyer', avatar_url: null, branch_code: 'AI', branch_name: 'AI & ML', batch: 2025,
    current_job: 'ML Engineer', current_company: 'Microsoft', linkedin_url: null, pillars: ['academic', 'hackathon'],
    bio: 'University rank holder. Works on speech models.',
    top_achievements: [
      { id: 'm-x3', pillar: 'academic', event_name: 'Final CGPA (VTU rank 3)', event_date: '2025-07-30', level: null, result: null, cgpa: 9.8, points: null },
      { id: 'm-x4', pillar: 'hackathon', event_name: 'Microsoft Imagine Cup India', event_date: '2024-11-10', level: 'national', result: 'third', cgpa: null, points: 40 }] },
  { id: 'm-al3', full_name: 'Naveen Kumar', avatar_url: null, branch_code: 'ME', branch_name: 'Mechanical', batch: 2024,
    current_job: 'Design Engineer', current_company: 'Bosch', linkedin_url: null, pillars: ['sports'],
    bio: 'Captained the BITM football team to two VTU titles.',
    top_achievements: [{ id: 'm-x5', pillar: 'sports', event_name: 'VTU Football Championship', event_date: '2023-03-12', level: 'state', result: 'gold', cgpa: null, points: 50 }] },
  { id: 'm-al4', full_name: 'Fathima Z', avatar_url: null, branch_code: 'EC', branch_name: 'Electronics', batch: 2025,
    current_job: 'Firmware Engineer', current_company: 'Texas Instruments', linkedin_url: null, pillars: ['hackathon'],
    bio: 'Hardware hacker, IoT for agriculture.',
    top_achievements: [{ id: 'm-x6', pillar: 'hackathon', event_name: 'IEEE Hardware Hack', event_date: '2024-08-04', level: 'national', result: 'first', cgpa: null, points: 80 }] },
];

// ---------- Admin (demo HOD) ----------
export const hod: Profile = {
  ...p('m-hod', 'Dr. B. M. Vidyavathi', '', 'AI', 2000, []), role: 'super_admin', usn: null, join_year: null, graduation_year: null,
  bio: 'HOD, AI & ML Department', skills: [],
};

export const pendingAchievements = [
  { id: 'm-q1', student_id: 'm-s4', pillar: 'hackathon' as const, event_name: 'Code for Karnataka 2026', event_date: '2026-11-22', level: 'state' as const, result: 'first' as const,
    cgpa: null, points: null, status: 'pending' as const, proof_url: 'm-s4/cert.pdf', event_link: 'https://example.org/c4k', created_at: '2026-12-04T08:10:00Z',
    student: { full_name: 'Meghana P', usn: '3BR24CD018', branch_code: 'CD' } },
  { id: 'm-q2', student_id: 'm-s5', pillar: 'sports' as const, event_name: 'VTU Zonal Football', event_date: '2026-11-28', level: 'state' as const, result: 'silver' as const,
    cgpa: null, points: null, status: 'pending' as const, proof_url: 'm-s5/cert.jpg', event_link: null, created_at: '2026-12-04T12:40:00Z',
    student: { full_name: 'Vikram Reddy', usn: '3BR24ME022', branch_code: 'ME' } },
  { id: 'm-q3', student_id: 'm-s6', pillar: 'academic' as const, event_name: 'Semester 2 CGPA', event_date: '2026-08-01', level: null, result: null,
    cgpa: 9.2, points: null, status: 'pending' as const, proof_url: 'm-s6/marks.pdf', event_link: null, created_at: '2026-12-05T06:00:00Z',
    student: { full_name: 'Sneha Kulkarni', usn: '3BR25AI003', branch_code: 'AI' } },
];

export const pendingEvents: CampusEvent[] = [
  { id: 'm-pe1', title: 'Hack Bengaluru Winter 2027', type: 'hackathon', mode: 'offline', location: 'Bengaluru', state: 'Karnataka',
    start_date: '2027-01-30', end_date: '2027-01-31', registration_deadline: '2027-01-20', url: 'https://example.org/hbw',
    description: 'Found by the Event Discovery Agent. 24-hour open-innovation hackathon.', is_past: false, interested_count: 0, interested: false },
  { id: 'm-pe2', title: 'Inter-university Badminton Open', type: 'sports', mode: 'offline', location: 'Mysuru', state: 'Karnataka',
    start_date: '2027-02-10', end_date: null, registration_deadline: '2027-01-31', url: 'https://example.org/badminton',
    description: 'Found by the Event Discovery Agent. Singles and doubles.', is_past: false, interested_count: 0, interested: false },
];

export const activity = [
  { id: 'm-ac1', admin_name: 'Prof. Ravi K', action: 'verified_achievement', target_type: 'achievement', created_at: '2026-12-04T09:00:00Z' },
  { id: 'm-ac2', admin_name: 'Dr. B. M. Vidyavathi', action: 'created_post', target_type: 'feed_post', created_at: '2026-12-03T10:00:00Z' },
  { id: 'm-ac3', admin_name: 'Prof. Ravi K', action: 'rejected_achievement', target_type: 'achievement', created_at: '2026-12-02T15:30:00Z' },
  { id: 'm-ac4', admin_name: 'Dr. B. M. Vidyavathi', action: 'approved_event', target_type: 'event', created_at: '2026-12-01T07:00:00Z' },
];

export const admins = [
  { id: 'm-hod', full_name: 'Dr. B. M. Vidyavathi', college_email: 'hod.demo@bitm.edu.in', role: 'super_admin' as const },
  { id: 'm-ad1', full_name: 'Prof. Ravi K', college_email: 'ravi.k@bitm.edu.in', role: 'admin' as const },
];
