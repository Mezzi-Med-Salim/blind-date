export const MALE_FIRST_NAMES = [
  'James', 'Michael', 'David', 'Daniel', 'Matthew', 'Andrew', 'Joshua', 'Ryan', 'Ethan', 'Noah',
  'Liam', 'Lucas', 'Omar', 'Karim', 'Youssef', 'Arjun', 'Rahul', 'Wei', 'Hiroshi', 'Mateo',
  'Diego', 'Gabriel', 'Samuel', 'Benjamin', 'Nathan', 'Adam', 'Elijah', 'Marcus', 'Kwame', 'Tariq',
  'Ivan', 'Luca', 'Felix', 'Hugo', 'Leo', 'Rafael', 'Thomas', 'Jonah', 'Ali', 'Sebastian',
];

export const FEMALE_FIRST_NAMES = [
  'Emma', 'Olivia', 'Sophia', 'Ava', 'Isabella', 'Mia', 'Amelia', 'Harper', 'Charlotte', 'Grace',
  'Chloe', 'Zoe', 'Layla', 'Nora', 'Leila', 'Fatima', 'Amira', 'Priya', 'Ananya', 'Mei',
  'Yuki', 'Sofia', 'Valentina', 'Lucia', 'Hannah', 'Sarah', 'Emily', 'Abigail', 'Ella', 'Aisha',
  'Ines', 'Clara', 'Elena', 'Julia', 'Maya', 'Naomi', 'Ruby', 'Lina', 'Salma', 'Victoria',
];

export const LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez',
  'Hernandez', 'Lopez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee',
  'Perez', 'Thompson', 'White', 'Harris', 'Clark', 'Lewis', 'Walker', 'Hall', 'Young', 'King',
  'Wright', 'Scott', 'Green', 'Baker', 'Adams', 'Nelson', 'Carter', 'Mitchell', 'Roberts', 'Turner',
  'Patel', 'Shah', 'Chen', 'Wang', 'Kim', 'Nguyen', 'Tanaka', 'Mezzi', 'Haddad', 'Benali',
  'Rossi', 'Silva', 'Costa', 'Novak', 'Kowalski', 'Mensah', 'Okafor', 'Ibrahim', 'Rahman', 'Cohen',
];

export interface DepartmentPlan {
  name: string;
  count: number;
  description: string;
  positions: string[];
  managerTitle: string;
  salary: [number, number];
}

/**
 * 248 active employees: Technology 32%, Marketing 18%, Sales 16%, HR 10%, Finance 9%,
 * and the remaining 15% across smaller departments shown as "Others" on the dashboard.
 */
export const DEPARTMENT_PLAN: DepartmentPlan[] = [
  {
    name: 'Technology',
    count: 79,
    description: 'Engineering, product and IT',
    managerTitle: 'VP of Engineering',
    positions: ['Software Engineer', 'Senior Software Engineer', 'Frontend Developer', 'Backend Developer', 'DevOps Engineer', 'QA Engineer', 'Data Engineer', 'Product Manager', 'UX Designer', 'Engineering Manager'],
    salary: [72000, 165000],
  },
  {
    name: 'Marketing',
    count: 45,
    description: 'Brand, content and growth',
    managerTitle: 'Marketing Director',
    positions: ['Marketing Specialist', 'Content Strategist', 'SEO Specialist', 'Brand Manager', 'Social Media Manager', 'Growth Marketer', 'Graphic Designer'],
    salary: [52000, 120000],
  },
  {
    name: 'Sales',
    count: 40,
    description: 'New business and account management',
    managerTitle: 'Head of Sales',
    positions: ['Account Executive', 'Sales Development Rep', 'Account Manager', 'Sales Engineer', 'Regional Sales Manager'],
    salary: [50000, 130000],
  },
  {
    name: 'HR',
    count: 25,
    description: 'People operations, talent and culture',
    managerTitle: 'HR Director',
    positions: ['HR Generalist', 'Talent Acquisition Specialist', 'HR Business Partner', 'Payroll Specialist', 'L&D Specialist', 'Recruiter'],
    salary: [48000, 115000],
  },
  {
    name: 'Finance',
    count: 22,
    description: 'Accounting, FP&A and treasury',
    managerTitle: 'Finance Director',
    positions: ['Accountant', 'Financial Analyst', 'Senior Accountant', 'Controller', 'Accounts Payable Specialist'],
    salary: [55000, 140000],
  },
  {
    name: 'Operations',
    count: 15,
    description: 'Facilities, procurement and logistics',
    managerTitle: 'Operations Manager',
    positions: ['Operations Analyst', 'Office Manager', 'Procurement Specialist', 'Facilities Coordinator'],
    salary: [45000, 105000],
  },
  {
    name: 'Customer Support',
    count: 14,
    description: 'Customer success and support',
    managerTitle: 'Support Manager',
    positions: ['Support Specialist', 'Customer Success Manager', 'Technical Support Engineer'],
    salary: [40000, 90000],
  },
  {
    name: 'Legal',
    count: 8,
    description: 'Contracts, compliance and privacy',
    managerTitle: 'General Counsel',
    positions: ['Legal Counsel', 'Paralegal', 'Compliance Officer'],
    salary: [65000, 170000],
  },
];

export const GOAL_POOL = [
  'Complete leadership training program',
  'Improve customer satisfaction score by 10%',
  'Deliver Q4 roadmap milestones on time',
  'Mentor a junior team member',
  'Reduce average response time by 15%',
  'Obtain a professional certification',
  'Document team processes and runbooks',
  'Increase pipeline coverage to 3x',
  'Automate a recurring manual report',
  'Present at an internal knowledge-sharing session',
  'Improve code review turnaround time',
  'Launch two new marketing campaigns',
  'Close the quarter with zero audit findings',
  'Cross-train on a second business process',
];

export const REVIEW_COMMENTS: Record<number, string[]> = {
  1: ['Performance is below expectations; a development plan has been agreed.'],
  2: ['Needs improvement in delivery consistency and communication.', 'Some goals missed; more support and clearer priorities needed.'],
  3: ['Solid, reliable contributor who meets expectations.', 'Meets expectations; good collaboration with the team.'],
  4: ['Exceeds expectations with strong ownership of key projects.', 'Consistently high quality work and a great team player.'],
  5: ['Outstanding impact across the organization; ready for more responsibility.', 'Exceptional performance and leadership this cycle.'],
};

export const OPEN_POSITIONS: Array<{ title: string; department: string; location: string; employmentType: string; daysAgo: number }> = [
  { title: 'Senior Backend Engineer', department: 'Technology', location: 'Remote', employmentType: 'Full-time', daysAgo: 52 },
  { title: 'Product Designer', department: 'Technology', location: 'San Francisco, CA', employmentType: 'Full-time', daysAgo: 45 },
  { title: 'DevOps Engineer', department: 'Technology', location: 'Remote', employmentType: 'Full-time', daysAgo: 38 },
  { title: 'Content Marketing Manager', department: 'Marketing', location: 'New York, NY', employmentType: 'Full-time', daysAgo: 60 },
  { title: 'Account Executive', department: 'Sales', location: 'Chicago, IL', employmentType: 'Full-time', daysAgo: 41 },
  { title: 'Financial Analyst', department: 'Finance', location: 'San Francisco, CA', employmentType: 'Full-time', daysAgo: 33 },
  { title: 'HR Business Partner', department: 'HR', location: 'Hybrid', employmentType: 'Full-time', daysAgo: 18 },
  { title: 'Customer Success Manager', department: 'Customer Support', location: 'Remote', employmentType: 'Contract', daysAgo: 9 },
];

export const CANDIDATE_NAMES = [
  'Alex Morgan', 'Jordan Blake', 'Taylor Reed', 'Casey Quinn', 'Riley Parker', 'Morgan Hayes', 'Jamie Brooks',
  'Avery Collins', 'Cameron Diaz', 'Drew Foster', 'Emerson Gray', 'Finley Hart', 'Harper Lane', 'Jessie Moss',
  'Kai Nolan', 'Logan Price', 'Micah Rowe', 'Noel Stone', 'Parker West', 'Quinn Young', 'Reese Adler',
  'Sage Bennett', 'Skyler Cruz', 'Rowan Ellis', 'Dakota Fox', 'Elliot Grant', 'Hayden Ivers', 'Jules Kerr',
  'Kendall Lowe', 'Lane Mercer', 'Marley Nash', 'Oakley Pace', 'Peyton Ray', 'River Shaw', 'Shiloh Todd', 'Tatum Vance',
];
