// The apps on the roadmap at https://openact.ing/apps-roadmap. Change the list here, not in the page.
// "Reserved" means the app id is held for an official app, with no design yet.
// "Exploring" means a first idea or design exists, with no code.
// "Designed" means a written plan exists. Code starts later.
export type Stage = "Designed" | "Exploring" | "Reserved";
export interface RoadmapApp { name: string; text: string; stage: Stage; plan: string }
export interface ThirdPartyApp { name: string; publisher: string; text: string; stage: Stage }

export const OFFICIAL_APPS: RoadmapApp[] = [
  { name: "Pages", text: "Marketing pages on your own domain, with no CMS. Each page is one file. Agents write and update pages, with versions, forms and SEO files.", stage: "Designed", plan: "Plan to be set" },
  { name: "Webinar", text: "Evergreen webinars with a room, polls and offers. An AI agent and your team answer questions in the chat.", stage: "Designed", plan: "Director" },
  { name: "Academy", text: "Courses that an agent writes for each learner, with a coach, real work to submit and progress on every step.", stage: "Designed", plan: "Director" },
  { name: "Inbox", text: "Team inboxes on your own domain, for people and for agents. Contractors get addresses, and removed people leave an archive.", stage: "Designed", plan: "Free core, paid hosted mail" },
  { name: "Campaigns", text: "One goal, one audience and one conversion across posts, email, social, pages and ads. The agent drafts and a person approves.", stage: "Exploring", plan: "Plan to be set" },
  { name: "Booking", text: "Weekly availability, calendar busy times and booking links. Other apps, such as Advisory, add a Pick a time step.", stage: "Reserved", plan: "Plan to be set" },
  { name: "Contacts", text: "People and companies outside your company. A light CRM with notes and follow-ups.", stage: "Reserved", plan: "Plan to be set" },
  { name: "Support", text: "A help desk with tickets, replies and a help center.", stage: "Reserved", plan: "Plan to be set" },
  { name: "Workflow", text: "Approvals and automations that run across apps. Build them as visual agent workflows.", stage: "Reserved", plan: "Plan to be set" },
  { name: "Events", text: "Events with sign-ups, reminders and a shared calendar.", stage: "Reserved", plan: "Plan to be set" },
  { name: "Directory", text: "A company directory of people, teams and roles, with search.", stage: "Reserved", plan: "Plan to be set" },
  { name: "Profiles", text: "A profile for each person with a photo, bio, skills, links and time zone.", stage: "Reserved", plan: "Plan to be set" },
  { name: "Groups", text: "Groups and teams with members, posts and shared files.", stage: "Reserved", plan: "Plan to be set" },
  { name: "Tasks", text: "Personal and team to-do lists that live outside projects.", stage: "Reserved", plan: "Plan to be set" },
  { name: "UTM Manager", text: "Short codes, such as ?u=, that map to full UTM values. One place to make and track campaign links.", stage: "Exploring", plan: "Plan to be set" },
  { name: "Ideal Customer Pages", text: "Landing pages that match each ad in real time. An agent chat refreshes the page for each audience.", stage: "Exploring", plan: "Plan to be set" },
  { name: "Caller", text: "Upload a photo of business phone numbers. An agent calls each number with your prompts.", stage: "Exploring", plan: "Plan to be set" }
];

export const THIRD_PARTY_APPS: ThirdPartyApp[] = [
  { name: "Orbytt", publisher: "Orbytt", text: "Find remote talent in the US and the Philippines, and hire them as contractors on your projects. A mockup is in the repository.", stage: "Exploring" },
  { name: "SkilledCrest badges", publisher: "SkilledCrest", text: "Issue Open Badges 3.0 credentials from Academy. Learners keep every badge in one wallet, and anyone can verify a badge.", stage: "Designed" },
  { name: "A/GEO", publisher: "A/GEO Research", text: "Check how search engines and AI assistants see your website, and plan fixes.", stage: "Exploring" }
];
