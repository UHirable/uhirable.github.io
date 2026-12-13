// =========================================================
//  Get Paid to Train AI – platforms that pay for AI work
//  To add a platform: copy one { ... } block (with the comma after it),
//  paste it, and change the text between the quotes.
//  deal: how it pays (big)   dealLabel: small label above it   perk: pay details
//  countries: one short line   roles: tags (those starting with "AI " show as AI tags)
//  src: short name used to count clicks
//  featured: true + headline, stats [[big, label, small]], steps: a wide first card (optional)
//  Only facts checked on the platform's own pages.
// =========================================================
const TRAIN_AI = [
  {
    name: "Begun",
    src: "begun",
    featured: true,   // shown first as a wide card with the big numbers below
    tag: "Expert Network · formerly Ethos",
    headline: "Get paid by the hour for what you already know",
    tagline: "Begun matches experienced professionals with paid AI training, expert calls and studies, and part-time or full-time roles. You talk to Begun's AI once, then it brings you work that fits your experience.",
    stats: [["~$100/hr", "AI training", "Begun's example"], ["~$400/hr", "Expert calls", "Begun's example"], ["185+", "Countries", "550K+ experts"]],
    steps: ["Sign up", "Talk to Begun's AI for about 15 minutes", "Get matched to paid work"],
    countries: "Open worldwide. Each opportunity sets its own requirements.",
    deal: "PAID BY THE HOUR",
    dealLabel: "How it pays",
    perk: "A rate on each opportunity. Best with several years of experience in your field; work depends on matches",
    cta: "Join Begun and Get Matched",
    roles: ["AI Training Tasks", "Expert Calls", "Studies", "Part-Time Roles", "Full-Time Roles", "Finance", "HR & Recruiting", "Remote"],
    link: "https://app.begun.com/refer/afxv40tnd21b"
  },
  {
    name: "Mercor",
    src: "mercor",
    tag: "Hourly AI Contracts",
    tagline: "Remote hourly contracts on AI projects, for people with experience in a field.",
    countries: "Depends on the listing. Read its location line.",
    deal: "PAID HOURLY",
    dealLabel: "How it pays",
    perk: "An hourly rate on each listing, paid weekly through Stripe or Wise",
    cta: "Apply on Mercor",
    roles: ["Software & Machine Learning", "Medicine", "Law", "Finance & Accounting", "Science & Research", "Business", "Remote"],
    link: "https://t.mercor.com/vU87Z"
  },
  {
    name: "Terac",
    src: "terac",
    tag: "Paid Studies",
    tagline: "Paid studies for one profession at a time, project-based or one-time.",
    countries: "Depends on the study. Many name the US, or the US, UK, Canada, Australia and New Zealand.",
    deal: "PAID PER STUDY",
    dealLabel: "How it pays",
    perk: "A rate on each study. Withdraw to your bank account, minimum $12.50",
    cta: "Open Terac",
    roles: ["AI Training Tasks", "Assessments", "Interviews", "Voice Recordings", "Engineers", "Accountants", "Product Managers", "Marketers"],
    link: "https://terac.com/refer/bc955b86"
  },
  {
    name: "Clickworker",
    src: "clickworker",
    tag: "Micro-Tasks",
    tagline: "Small tasks from your phone or computer. Pick the ones you want and work when you want.",
    countries: "Many countries. Registration closes for a country when there is no work for it.",
    deal: "PAID PER TASK",
    dealLabel: "How it pays",
    perk: "Paid weekly. PayPal, Payoneer and other methods, depending on your country",
    cta: "Join Clickworker",
    roles: ["AI Training Tasks", "Surveys", "Voice Recordings", "Photos & Videos", "Web Research", "App Testing", "Text Writing", "iOS & Android App"],
    link: "https://www.clickworker.com/clickworker?customer=false&utm_source=31810917&utm_campaign=CW4CW&utm_medium=email"
  },
  {
    name: "micro1",
    src: "micro1",
    tag: "Expert AI Roles",
    tagline: "Remote AI training roles for people with experience in a field. You rate AI answers, write prompts and review results in your own area.",
    countries: "Depends on the role. Check each listing before you apply.",
    deal: "PAY SET PER ROLE",
    dealLabel: "How it pays",
    perk: "Each role shows its own pay. First step: a 20 to 40 minute interview with micro1's AI interviewer, Zara",
    cta: "See micro1 Roles",
    roles: ["AI Training Tasks", "AI Interview First", "Rating AI Answers", "Writing Prompts", "Data Annotation", "Remote"],
    link: "https://refer.micro1.ai/referral/jobs?referralCode=7c3af280-708b-428d-b905-c533aff0cc66&utm_source=referral&utm_medium=share&utm_campaign=job_referral"
  }
];
