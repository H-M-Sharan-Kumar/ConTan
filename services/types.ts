// Shapes mirror the Supabase views/tables in docs/API.md.
export type Pillar = 'academic' | 'hackathon' | 'sports';
export type Board = Pillar | 'overall';
export type Group = 'junior' | 'senior';
export type Level = 'college' | 'state' | 'national';
export type Result = 'first' | 'second' | 'third' | 'participation' | 'gold' | 'silver' | 'bronze';
export type Status = 'pending' | 'verified' | 'rejected';

export interface Profile {
  id: string;
  role: 'student' | 'admin' | 'super_admin';
  full_name: string;
  usn: string | null;
  branch_code: string | null;
  join_year: number | null;
  graduation_year: number | null;
  is_alumni: boolean;
  avatar_url: string | null;
  bio: string | null;
  skills: string[];
  github_url: string | null;
  linkedin_url: string | null;
  current_job: string | null;
  current_company: string | null;
}

export interface Achievement {
  id: string;
  student_id: string;
  pillar: Pillar;
  event_name: string;
  event_date: string;
  level: Level | null;
  result: Result | null;
  cgpa: number | null;
  points: number | null;
  status: Status;
  rejection_reason?: string | null;
}

export interface LeaderRow {
  student_id: string;
  full_name: string;
  usn: string;
  avatar_url: string | null;
  branch_code: string;
  group: Group;
  academic_cgpa: number | null;
  hackathon_points: number;
  sports_points: number;
  overall_score: number;
  academic_rank: number | null;
  hackathon_rank: number | null;
  sports_rank: number | null;
  overall_rank: number | null;
}

export interface Media { type: 'image' | 'video'; path: string; url?: string; duration?: number; caption?: string }
export interface Comment { id: string; author: string; body: string; created_at: string }
export interface Post {
  id: string;
  author_name: string;
  body: string;
  media: Media[];
  is_pinned: boolean;
  created_at: string;
  tags: { id: string; full_name: string }[];
  likes: number;
  liked: boolean;
  comments: Comment[];
}

export interface CampusEvent {
  id: string;
  title: string;
  type: 'hackathon' | 'sports';
  mode: 'online' | 'offline';
  location: string | null;
  state: string | null;
  start_date: string | null;
  end_date: string | null;
  registration_deadline: string | null;
  url: string;
  description: string | null;
  is_past: boolean;
  interested_count: number;
  interested: boolean;
}

export interface TeamMember { user_id: string; is_owner: boolean; full_name: string; avatar_url: string | null; skills: string[] }
export interface Team {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  skills_needed: string[];
  max_members: number;
  apply_by: string | null;
  status: 'open' | 'full' | 'closed';
  event_title: string;
  event_type: 'hackathon' | 'sports' | null;
  members: TeamMember[];
  requested: boolean;
}
export interface TeamMessage { id: string; team_id: string; sender_id: string; sender_name: string; body: string; created_at: string }

export interface AppNotification { id: string; type: string; title: string; body: string | null; link: string | null; is_read: boolean; created_at: string }

export interface Alumnus {
  id: string;
  full_name: string;
  avatar_url: string | null;
  branch_code: string;
  branch_name: string;
  batch: number;
  current_job: string | null;
  current_company: string | null;
  linkedin_url: string | null;
  pillars: Pillar[];
  top_achievements: { id: string; pillar: Pillar; event_name: string; event_date: string; level: Level | null; result: Result | null; cgpa: number | null; points: number | null }[];
  bio?: string | null;
}

export interface Stats { verified: number; students: number; openTeams: number; upcoming: number }
