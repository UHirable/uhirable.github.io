// =========================================================
//  ✏️  THIS IS THE ONLY FILE YOU EDIT TO ADD / REMOVE JOBS
//
//  • To ADD a job: copy one whole { ... } block (with its comma),
//    paste it, and change the text between the quotes " ".
//  • To REMOVE a job: delete its whole { ... } block.
//  • id: short unique name, English letters and dashes only.
//  • page: the job's own share page (Claude makes it for you).
//  • countries: shown as tags AND added to the country dropdown.
//    Use ["Worldwide"] for a job open to every country.
//  • brief: 1–2 lines shown on the card.
//  • The lists (responsibilities, requirements...) show on the
//    "More details" page. Leave a list empty [] to hide it.
// =========================================================

const APPLY_FORM = ""; // default form for jobs without their own applyLink


const JOBS = [
  {
    id: "hematology-oncology-physician-ai-training-remote-us",
    page: "/job-hematology-oncology-physician-ai-training-remote-us",
    title: "Hematology / Oncology Physician (AI Training, Remote)",
    company: "Confidential employer",
    industry: "AI training · Healthcare",
    countries: ["United States"],
    location: "Remote, United States",
    tags: ["Remote", "Contract", "Part-time hours", "Physicians"],
    brief: "Use your outpatient hematology/oncology experience to review and improve AI-written clinical notes, on flexible hours from anywhere in the US.",
    eligibility: "For physicians based in the United States. Flexible hours, and it can be done alongside a full-time job. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=hematology-oncology-physician-ai-training-remote-us",
    overview: "An AI company is engaging Hematology/Oncology Physicians for a project that trains AI systems used in clinical documentation. You review AI-generated transcripts and notes from outpatient hematology/oncology visits and give feedback on accuracy, clinical completeness and clarity. It is a remote contract of about three months, with flexible hours that can sit alongside a full-time clinical job.",
    responsibilities: [
      "Review and annotate AI-generated transcripts of outpatient hematology/oncology visits for accuracy, completeness and clarity.",
      "Assess AI-generated HPIs, interval histories and Assessment and Plans, and say what should be included.",
      "Comment on chemotherapy cycles, treatment toxicities, lab discussions and clinical decision making in the notes.",
      "Give feedback on how well the AI reflects real clinical reasoning and follow-up visits.",
      "Help improve AI scribe outputs or EHR note templates when needed."
    ],
    requirements: [
      "MD, DO or equivalent, board certified or board eligible in Hematology and/or Oncology.",
      "At least 2 years of recent outpatient clinical experience after fellowship.",
      "Confident writing HPIs, interval histories and Assessment and Plans for outpatient oncology or hematology.",
      "Strong knowledge of chemotherapy cycles, side-effect management and lab interpretation.",
      "Experience with AI scribes, EHR templates, annotation or chart review is a plus."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "mathematics-expert-ai-training-remote",
    page: "/job-mathematics-expert-ai-training-remote",
    title: "Mathematics Expert, MSc or PhD (AI Training, Remote)",
    company: "Confidential employer",
    industry: "AI training · Mathematics",
    countries: ["United Kingdom", "Germany", "France", "Spain", "Italy", "Poland", "Romania", "Hungary", "Switzerland", "India"],
    location: "Remote (UK, Europe and India)",
    tags: ["Remote", "Contract", "About 15 hours a week", "Python"],
    brief: "Create, solve and check advanced maths tasks with Python for an AI training project, on flexible hours.",
    eligibility: "For candidates living in the UK, France, Germany, Switzerland, Poland, Romania, Hungary, Italy, Spain or India. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=mathematics-expert-ai-training-remote",
    overview: "An AI company needs Mathematics Experts for a project that trains AI on advanced mathematical problem solving. You create, solve, review and validate maths tasks that are completed with Python and command-line tools: turning a problem into a computational procedure, implementing the equations, getting a reproducible result and checking it is mathematically and numerically valid. Remote contract, about 15 hours a week, with flexible hours including weekends. Pay is per accepted task.",
    responsibilities: [
      "Solve and validate advanced mathematical and computational problems.",
      "Translate mathematical requirements into precise, executable workflows.",
      "Implement the work in Python and command-line tools.",
      "Use Python to automate calculations, numerical experiments, visualisation and result checks."
    ],
    requirements: [
      "An MSc or PhD in Mathematics, Applied Mathematics, Statistics, Operations Research, Computational Science or a close field; or a BSc plus 1 to 2 years of maths-focused professional or research work at strong institutions.",
      "Strong practical Python (NumPy, SciPy, SymPy, pandas or similar).",
      "Deep knowledge of at least one area: numerical analysis, optimisation, probability, statistics, discrete maths, algebra, geometry, modelling or dynamical systems.",
      "Preferred: earlier LLM maths work, postdocs, lecturers, and optimisation, OR or quant professionals. Not a fit: tutors, undergraduates and BSc-only profiles."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "ai-trainer-mathematics-statistics-remote",
    page: "/job-ai-trainer-mathematics-statistics-remote",
    title: "AI Trainer, Mathematics and Statistics (Remote)",
    company: "Confidential employer",
    industry: "AI training · Mathematics",
    countries: ["Worldwide"],
    location: "Remote, worldwide",
    tags: ["Remote", "Contract", "15+ hours a week", "Python"],
    brief: "For mathematicians and statisticians who have already done paid AI training work: build hard tasks and check AI answers.",
    eligibility: "Open to candidates in any country. Earlier paid AI training or model evaluation work is required. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=ai-trainer-mathematics-statistics-remote",
    overview: "An AI company is looking for computational mathematicians, statisticians and optimisation experts who have already done paid AI training or model evaluation. You create challenging technical tasks, write reference solutions and grading criteria, and check AI-generated proofs, calculations, code and models for errors. Remote contract, 15+ hours a week on a flexible schedule. Pay is per accepted task.",
    responsibilities: [
      "Create realistic computational maths and statistics tasks that challenge advanced AI models.",
      "Write task instructions, reproducible environments, reference solutions and grading criteria.",
      "Evaluate AI-generated proofs, calculations, code, models and optimisations.",
      "Spot logical errors, wrong assumptions, numerical instability and incorrect statistical methods."
    ],
    requirements: [
      "Earlier paid experience training, evaluating or benchmarking AI systems on maths or technical tasks.",
      "Strong practical Python.",
      "Deep expertise in at least one area such as applied maths, scientific computing, operations research, optimisation, theorem proving, probability, statistics or numerical methods.",
      "Public proof of skill helps: publications, Google Scholar, arXiv, open-source code, competition results or notebooks.",
      "A master's degree, PhD or equivalent computational work is preferred."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "ai-trainer-physical-sciences-remote",
    page: "/job-ai-trainer-physical-sciences-remote",
    title: "AI Trainer, Physical Sciences (Remote)",
    company: "Confidential employer",
    industry: "AI training · Physics and chemistry",
    countries: ["Worldwide"],
    location: "Remote, worldwide",
    tags: ["Remote", "Contract", "15+ hours a week", "Python"],
    brief: "For physicists, chemists and materials scientists with paid AI training experience: build hard science tasks and check AI work.",
    eligibility: "Open to candidates in any country. Earlier paid AI training or model evaluation work is required. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=ai-trainer-physical-sciences-remote",
    overview: "An AI company is looking for computational physical scientists who have already done paid AI training or model evaluation. You create challenging science tasks, write reference solutions and grading criteria, and check AI-generated calculations, code, simulations and models. Fields include physics, astronomy, materials science, chemistry and scientific simulation. Remote contract, 15+ hours a week on a flexible schedule. Pay is per accepted task.",
    responsibilities: [
      "Create realistic computational physical-science tasks that challenge advanced AI models.",
      "Write task instructions, reproducible environments, reference solutions and grading criteria.",
      "Evaluate AI-generated calculations, code, simulations and models.",
      "Spot invalid assumptions, numerical errors, physically impossible results and reproducibility failures."
    ],
    requirements: [
      "Earlier paid experience training, evaluating or benchmarking AI systems on scientific or technical tasks.",
      "Strong practical Python (NumPy, SciPy, SymPy, Astropy, PyTorch, JAX or similar).",
      "Deep expertise in physics, astronomy, materials science, chemistry, computational physics or chemistry, or scientific simulation.",
      "Public proof of skill helps: publications, Google Scholar, arXiv, open-source code or notebooks.",
      "A master's degree, PhD or equivalent computational work is preferred."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "mechanical-engineering-expert-ai-training-remote",
    page: "/job-mechanical-engineering-expert-ai-training-remote",
    title: "Mechanical Engineering Expert (AI Training, Remote)",
    company: "Confidential employer",
    industry: "AI training · Engineering",
    countries: ["Worldwide"],
    location: "Remote, worldwide",
    tags: ["Remote", "Contract", "About 15 hours a week", "Python"],
    brief: "Model, simulate and check mechanical engineering tasks with Python and coding agents for an AI training project.",
    eligibility: "Open to candidates in any country. Strong coding and experience with coding agents are required. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=mechanical-engineering-expert-ai-training-remote",
    overview: "An AI company needs Mechanical Engineering Experts for an AI training project covering design, physical modelling, simulation and technical problem solving. You turn physical requirements into computational models, build geometry and meshes, set materials, loads and boundary conditions, run simulations, and judge whether the result meets the design constraints. This is a coding-heavy role. Remote contract, about 15 hours a week, with flexible hours. Pay is per accepted task.",
    responsibilities: [
      "Solve and validate mechanical engineering problems in design, analysis, simulation, testing or R&D.",
      "Turn physical systems and requirements into analytical or computational models.",
      "Create or change geometry, meshes, materials, loads, contacts, constraints and solver inputs.",
      "Check structural, thermal, mechanical and multiphysics results against physical and design limits."
    ],
    requirements: [
      "A BSc, MSc or PhD in Mechanical Engineering or a close field, or a strong grasp of applied mechanics.",
      "Experience building analytical, computational or simulation-based engineering solutions.",
      "Practical Python or other coding skills.",
      "Practical experience using coding agents in your work."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "family-practice-physician-new-mexico",
    page: "/job-family-practice-physician-new-mexico",
    title: "Family Practice Physician (New Mexico)",
    company: "Confidential employer",
    industry: "Healthcare · Federal health service",
    countries: ["United States"],
    location: "Crownpoint, New Mexico, USA (on-site)",
    tags: ["On-site", "Contract", "1 year", "Physicians"],
    brief: "Primary care for a federal rural health facility in New Mexico, Monday to Friday, on a one-year contract.",
    eligibility: "For physicians with a full, unrestricted US medical license, current DEA registration, BLS and ACLS. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=family-practice-physician-new-mexico",
    overview: "A federal healthcare facility in Crownpoint, New Mexico, with satellite clinics in Thoreau and Pueblo Pintado, needs Family Practice Physicians for primary care in a rural community. Monday to Friday, 8 am to 5 pm, 40 to 50 hours a week, fully on-site. The base period runs from October 2026 to September 2027, with an option year after it.",
    responsibilities: [
      "Provide primary care, same-day and follow-up visits.",
      "Assess and treat patients, coordinate care and make referrals.",
      "Keep continuity of care within your approved scope and privileges.",
      "Work at Crownpoint and the satellite clinics as assigned."
    ],
    requirements: [
      "Board certification in Family Medicine or Internal Medicine.",
      "At least 2 years of clinical experience in a hospital or comparable setting.",
      "A current, full and unrestricted US medical license.",
      "Current DEA registration where applicable, and current BLS and ACLS (PALS where applicable).",
      "Able to meet federal health service credentialing and privileging requirements."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "registered-nurse-shiprock-new-mexico",
    page: "/job-registered-nurse-shiprock-new-mexico",
    title: "Registered Nurse (Shiprock, New Mexico)",
    company: "Confidential employer",
    industry: "Healthcare · Federal health service",
    countries: ["United States"],
    location: "Shiprock, New Mexico, USA (on-site)",
    tags: ["On-site", "Contract", "1 year", "Nursing"],
    brief: "Long-term federal nursing assignment in Shiprock, New Mexico, with up to $2,000 relocation support. 15 openings.",
    eligibility: "For US nationals with an active RN license from any US state. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=registered-nurse-shiprock-new-mexico",
    overview: "A federal health service hospital in Shiprock, New Mexico, needs experienced Registered Nurses for a long-term assignment of one year. There are 15 openings. The role is in person, with a flexible schedule, health insurance and up to $2,000 of relocation support.",
    responsibilities: [
      "Provide nursing care in a federal healthcare setting.",
      "Assess patients and carry out care plans.",
      "Work with physicians and the wider care team.",
      "Keep accurate clinical records."
    ],
    requirements: [
      "An active RN license from any US state.",
      "At least 3 years of nursing experience.",
      "Current BLS certification.",
      "Preferred: ACLS, PALS, TNCC, ATCN or NLS, and experience in ambulatory, primary, outpatient, rural or federal health settings.",
      "US national."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "registered-nurse-inpatient-pediatrics-new-mexico",
    page: "/job-registered-nurse-inpatient-pediatrics-new-mexico",
    title: "Registered Nurse, Inpatient Pediatrics (New Mexico)",
    company: "Confidential employer",
    industry: "Healthcare · Federal health service",
    countries: ["United States"],
    location: "Shiprock, New Mexico, USA (on-site)",
    tags: ["On-site", "Contract", "Immediate start", "Nursing"],
    brief: "Two immediate openings for pediatric inpatient RNs at a federal medical center, 12-hour rotating shifts, with relocation support.",
    eligibility: "For US nationals with an active, unrestricted RN license. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=registered-nurse-inpatient-pediatrics-new-mexico",
    overview: "A federal medical center in Shiprock, New Mexico, needs two Registered Nurses for its Inpatient Pediatrics department, starting immediately. Full-time contract for one year, on 12-hour rotating shifts, with up to $2,000 of relocation support.",
    responsibilities: [
      "Provide direct inpatient pediatric nursing care.",
      "Assess patients and write individual care plans.",
      "Give medications, IV therapy and prescribed treatments, and respond to changes in condition.",
      "Take part in Code Blue and Rapid Response events.",
      "Keep accurate electronic records and follow HIPAA, safety and infection-control rules."
    ],
    requirements: [
      "An active and unrestricted RN license.",
      "Current BLS, ACLS and PALS.",
      "Experience in inpatient, pediatric, acute care or medical-surgical nursing.",
      "Strong clinical assessment skills.",
      "US national."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "rn-tour-coordinator-new-mexico",
    page: "/job-rn-tour-coordinator-new-mexico",
    title: "Registered Nurse, Tour Coordinator (New Mexico)",
    company: "Confidential employer",
    industry: "Healthcare · Federal health service",
    countries: ["United States"],
    location: "Shiprock, New Mexico, USA (on-site)",
    tags: ["On-site", "Contract", "1 year", "Nursing leadership"],
    brief: "Coordinate nursing operations, patient flow and staffing at a federal medical center in New Mexico.",
    eligibility: "For experienced nurses with a BSN, an unrestricted RN license and charge nurse or supervisor experience. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=rn-tour-coordinator-new-mexico",
    overview: "A federal medical center in Shiprock, New Mexico, needs an experienced RN Tour Coordinator to run nursing operations and patient-care coordination on shift: patient flow, staffing, admissions and transfers, urgent situations, and communication between departments. One-year contract on rotating shifts, including nights, weekends and holidays.",
    responsibilities: [
      "Coordinate daily patient-care activities and nursing operations.",
      "Support staffing assignments, nursing rounds and staff coordination.",
      "Coordinate admissions, discharges and transfers, and monitor patient flow.",
      "Support emergency, urgent-care and crisis-management activities.",
      "Keep accurate nursing and administrative records and follow federal and hospital policies."
    ],
    requirements: [
      "Bachelor of Science in Nursing (BSN).",
      "A current, unrestricted RN license.",
      "At least 36 months of nursing experience.",
      "At least 2 years as a Tour Coordinator, Charge Nurse, Nursing Supervisor or similar.",
      "Able to work rotating shifts, including nights, weekends and holidays."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "diagnostic-ultrasound-technologist-arizona",
    page: "/job-diagnostic-ultrasound-technologist-arizona",
    title: "Diagnostic Ultrasound Technologist (Arizona)",
    company: "Confidential employer",
    industry: "Healthcare · Federal health service",
    countries: ["United States"],
    location: "Kayenta, Arizona, USA (on-site)",
    tags: ["On-site", "Contract", "1 year", "ARDMS"],
    brief: "Full-time ultrasound technologist for a federal health facility in Kayenta, Arizona. ARDMS and 3 years of experience needed.",
    eligibility: "For ARDMS-certified technologists who can work full-time in Kayenta, Arizona. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=diagnostic-ultrasound-technologist-arizona",
    overview: "A federal health facility in Kayenta, Arizona, needs a Diagnostic Ultrasound Technologist for a full-time, one-year assignment. You perform a broad range of diagnostic ultrasound exams on your own and work with radiologists.",
    responsibilities: [
      "Perform abdominal, RUQ, renal, pelvic and endovaginal exams.",
      "Perform OB/GYN exams, including emergent OB and ectopic studies, and Level II OB.",
      "Perform breast, thyroid, testicular and pediatric hip exams.",
      "Perform upper and lower extremity venous Doppler, carotid and vascular studies.",
      "Keep clinical records in the EHR and coordinate with radiologists."
    ],
    requirements: [
      "At least 36 months of professional diagnostic ultrasound experience.",
      "Current ARDMS certification.",
      "Current BLS certification.",
      "Able to meet federal credentialing, background check, immunisation and training requirements.",
      "Available for a full-time assignment in Kayenta, Arizona."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "account-executive-commercial-furniture-chicago",
    page: "/job-account-executive-commercial-furniture-chicago",
    title: "Account Executive (Commercial Furniture)",
    company: "Confidential employer",
    industry: "Commercial furniture & workplace interiors",
    countries: ["United States"],
    location: "Chicago area, IL (Hybrid)",
    tags: ["Hybrid", "Full-time", "B2B sales", "No visa sponsorship"],
    brief: "Win new accounts and grow existing ones for a commercial furniture and workplace interiors dealer in the Chicago area.",
    eligibility: "For candidates in or near the Chicago area, or ready to relocate at their own cost (no relocation assistance). The employer does not offer visa sponsorship. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=account-executive-commercial-furniture-chicago",
    overview: "A commercial furniture and workplace interiors dealer serving the Chicago and Milwaukee markets is hiring an Account Executive. Reporting to the Vice President of Sales, you develop new accounts and manage existing ones: you learn what each customer expects, set standards of performance, measure results and keep improving. The office is in Chicago's western suburbs and the role is hybrid.",
    responsibilities: [
      "Find, develop and win new business with new accounts, and maintain and grow existing accounts.",
      "Build account strategies and client partnerships, and set goals for each account.",
      "Give direction to project team members, account managers and coordinators on continuing business, including problem resolution.",
      "Call regularly on assigned customers to keep long-term customer satisfaction.",
      "Keep a working knowledge of the product lines (furniture, technology, flooring and architectural solutions) and recommend the right solution for each customer.",
      "Work with other departments and support the order management process from first quote to invoicing and payment.",
      "Represent the company at industry organisations, market-sector and community events."
    ],
    requirements: [
      "At least 4 years of successful experience in design, lead generation, account or project management, or complex business-to-business selling, preferably linked to design, construction or the office environment.",
      "Bachelor's degree with an emphasis on sales and marketing, or equivalent.",
      "Knowledge of the office furniture and furnishings industry and its major brands is a plus.",
      "Strong business development, presentation, writing and relationship-building skills.",
      "Self-directed and resourceful, with good problem solving and follow-through."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "new-business-development-commercial-furniture-chicago",
    page: "/job-new-business-development-commercial-furniture-chicago",
    title: "New Business Development (Real Estate, Architecture & Design)",
    company: "Confidential employer",
    industry: "Commercial furniture & workplace interiors",
    countries: ["United States"],
    location: "Chicago area, IL (Hybrid)",
    tags: ["Hybrid", "Full-time", "Lead generation", "No visa sponsorship"],
    brief: "Find and track sales opportunities that come through real estate, architecture and design, and project management firms in the Chicago area.",
    eligibility: "For candidates in or near the Chicago area, or ready to relocate at their own cost (no relocation assistance). The employer does not offer visa sponsorship. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=new-business-development-commercial-furniture-chicago",
    overview: "A commercial furniture and workplace interiors dealer in the Chicago area is hiring for New Business Development. You identify, track and manage sales opportunities influenced by the real estate, architecture and design (A&D), and project management communities, in the firms and territories assigned by the VP of Sales. Your work positions the company's account executives and account managers to complete the sale, installation and service. The role is hybrid, with routine travel to customer locations across Chicago and the suburban five-county area.",
    responsibilities: [
      "Identify, qualify and build relationships with decision makers at key real estate, A&D and project management firms.",
      "Develop and carry out strategies with other team members to secure project-specific opportunities.",
      "Add value to those firms by keeping them updated on knowledge, products and services.",
      "Build strong relationships with major product manufacturers and market their products to real estate, A&D and project management customers.",
      "Understand and promote the sales process, from customer quotation through order fulfilment to payment.",
      "Track opportunities and lead status, coordinate them with the team and keep the CRM records up to date.",
      "Represent the company at industry organisations, market-sector and community events."
    ],
    requirements: [
      "At least 4 years of successful lead-generation sales experience, with 2 to 3 years in the industry.",
      "Real estate experience or background is strongly preferred.",
      "Design background with furniture dealership experience is a plus.",
      "Able to travel routinely to customer locations in Chicago and the suburban five-county area, with occasional out-of-state travel to manufacturer meetings and training.",
      "Valid state driver's license.",
      "Strong presentation, writing and interpersonal skills. Microsoft Word, Excel, PowerPoint and Publisher.",
      "BA/BS degree preferred, with an emphasis on sales and marketing, or equivalent related experience."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "sales-intelligence-growth-analyst-chicago",
    page: "/job-sales-intelligence-growth-analyst-chicago",
    title: "Sales Intelligence & Growth Analyst",
    company: "Confidential employer",
    industry: "Commercial furniture & workplace interiors",
    countries: ["United States"],
    location: "Chicago area, IL (Hybrid)",
    tags: ["Hybrid", "Full-time", "Sales analytics & AI tools", "No visa sponsorship"],
    brief: "Turn CRM, market and company data into sales intelligence that tells a sales team where to spend its time.",
    eligibility: "For candidates in or near the Chicago area, or ready to relocate at their own cost (no relocation assistance). The employer does not offer visa sponsorship. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=sales-intelligence-growth-analyst-chicago",
    overview: "A commercial furniture and workplace interiors dealer in the Chicago area is hiring a Sales Intelligence & Growth Analyst. Reporting to the Vice President of Operations and Administration, you help the company identify, prioritise and pursue its best growth opportunities by turning internal and external data into sales intelligence. You work closely with sales leadership, business development and account executives, using AI, CRM, digital research tools and market data to answer one question: where should the sales team spend its time to create the most growth? The role is hybrid.",
    responsibilities: [
      "Use AI, digital research tools and market databases to identify prospective customers and emerging sales opportunities.",
      "Build targeted prospect lists from buying signals such as geography, industry, company size, growth, real estate activity, hiring, relocation and construction.",
      "Research accounts and opportunities before seller outreach: active projects, key stakeholders, decision makers, competitive position and buying triggers.",
      "Score and prioritise prospects and opportunities by likelihood, potential value and strategic fit, and identify whitespace by customer, segment, geography and seller.",
      "Build and maintain dashboards for sales activity, pipeline development and funnel health, and flag gaps early.",
      "Identify, test and roll out AI and digital tools for prospecting and research, and train the sales team to use them.",
      "Improve the quality of CRM data with the sales teams, and prepare recurring sales intelligence and funnel reports for leadership."
    ],
    requirements: [
      "Experience using AI, digital research tools and market databases to research accounts and identify prospects.",
      "Experience scoring or prioritising sales opportunities and building pipeline or funnel dashboards in a CRM and reporting tools.",
      "Experience improving CRM data quality and turning sales and market data into clear recommendations for sales leadership.",
      "Skills in market research, competitive analysis, lead generation and sales analytics."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "strategic-account-project-manager-chicago",
    page: "/job-strategic-account-project-manager-chicago",
    title: "Strategic Account Project Manager (Commercial Furniture)",
    company: "Confidential employer",
    industry: "Commercial furniture & workplace interiors",
    countries: ["United States"],
    location: "Chicago area, IL (Hybrid)",
    tags: ["Hybrid", "Full-time", "Account & project management", "No visa sponsorship"],
    brief: "Support key accounts for a commercial furniture dealer, from bids and RFPs to delivery, installation and close-out.",
    eligibility: "For candidates in or near the Chicago area, or ready to relocate at their own cost (no relocation assistance). The employer does not offer visa sponsorship. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=strategic-account-project-manager-chicago",
    overview: "A commercial furniture and workplace interiors dealer in the Chicago area is hiring a Strategic Account Project Manager. Reporting to the Vice President of Sales, you support the VP of Sales and the account executives on their accounts to keep and grow the business, and you represent the company at project and client meetings. On designated projects you are the customer's main point of contact. The role is hybrid, with travel to customer sites around Chicagoland and occasionally out of state.",
    responsibilities: [
      "Run sales calls with or without the VP of Sales or the account executives.",
      "Drive incremental business through bids, RFPs, mockups and workplace knowledge.",
      "Act as the main point of contact for the customer on designated projects.",
      "Build and maintain customer satisfaction on each account, and measure performance for quarterly reporting.",
      "Publish status reports for the sales team and the customer, and attend and take notes at project meetings.",
      "Coordinate installation drawings with the designer or architect, and delivery, service and installation with operations or outside contractors.",
      "Track orders with the sales coordinator, resolve punch-list items and close out orders for invoicing on time."
    ],
    requirements: [
      "Bachelor's degree.",
      "2 to 3 years of industry experience required. 4 to 6 years preferred.",
      "Strong customer service, presentation and organisational skills.",
      "Strong attention to detail with excellent follow-through.",
      "Solid computer skills: Word, Excel and Hedberg.",
      "Able to travel to other company offices, customers and manufacturer locations, including out of state.",
      "Valid state driver's license."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "director-of-sales-development-chicago",
    page: "/job-director-of-sales-development-chicago",
    title: "Director of Sales Development (Commercial Furniture)",
    company: "Confidential employer",
    industry: "Commercial furniture & workplace interiors",
    countries: ["United States"],
    location: "Chicago area, IL (Hybrid)",
    tags: ["Hybrid", "Full-time", "Sales leadership & coaching", "No visa sponsorship"],
    brief: "Lead and coach a team of 7 to 10 sales professionals toward consistent $4M+ annual sales each. A leadership role with no personal quota.",
    eligibility: "For candidates in or near the Chicago area, or ready to relocate at their own cost (no relocation assistance). The employer does not offer visa sponsorship. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=director-of-sales-development-chicago",
    overview: "A commercial furniture and workplace interiors dealer serving the Chicago and Milwaukee markets is hiring a Director of Sales Development. Reporting to the Senior Vice President of Sales, you lead a focused group of sales professionals who are building toward consistent $4M+ annual sales. Most are newer to the company or have fewer than five years in a sales role. This is a people-development and sales-leadership role, not an individual producer position: you carry no personal accounts and no sales quota. Success is measured by the growth, readiness, pipeline quality and sustained production of your team. The role is hybrid.",
    responsibilities: [
      "Lead, manage and hold accountable a team of 7 to 10 sales professionals, with weekly one-on-ones and monthly progress reviews.",
      "Create an individual development plan for each person, with milestones tied to readiness and consistent $4M+ production.",
      "Own the sales-development experience from onboarding to demonstrated proficiency: job shadowing, ride-alongs, meeting observation, proposal reviews and practice sessions.",
      "Coach each person to build a healthy pipeline and disciplined prospecting across clients, architects and designers, commercial real estate partners, general contractors and manufacturers.",
      "Review CRM activity, opportunity quality, next steps, close plans and forecast accuracy.",
      "Coach before and after discovery meetings, presentations, RFPs and negotiations, without taking over the account.",
      "Define development stages and graduation criteria, and give senior sales leadership evidence-based updates on progress, risks and readiness."
    ],
    requirements: [
      "8+ years of progressive B2B sales experience, including at least 3 years leading, coaching or developing sales professionals, with evidence of improved seller capability and results.",
      "Preferred backgrounds: commercial furniture, contract interiors, workplace solutions, architecture and design, commercial real estate, or a related consultative sales environment.",
      "Strong understanding of complex, relationship-based sales cycles with several client stakeholders.",
      "Experience coaching prospecting, discovery, account planning, opportunity strategy, presentations, RFPs, negotiation and closing.",
      "Experience with CRM tools, pipeline management, forecasting and sales metrics.",
      "Experience with or for an office furniture dealership or manufacturer is strongly preferred.",
      "Bachelor's degree, or an equivalent mix of education and relevant experience."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "interior-designer-commercial-furniture-chicago",
    page: "/job-interior-designer-commercial-furniture-chicago",
    title: "Interior Designer (Commercial Furniture)",
    company: "Confidential employer",
    industry: "Commercial furniture & workplace interiors",
    countries: ["United States"],
    location: "Chicago area, IL (Hybrid)",
    tags: ["Hybrid", "Full-time", "CET & AutoCAD", "No visa sponsorship"],
    brief: "Design and specify commercial furniture projects for a workplace interiors dealer: space plans, CET specifications and client presentations.",
    eligibility: "For candidates in or near the Chicago area, or ready to relocate at their own cost (no relocation assistance). The employer does not offer visa sponsorship. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=interior-designer-commercial-furniture-chicago",
    overview: "A commercial furniture and workplace interiors dealer in the Chicago area is hiring a Designer. You manage several projects at once, on your own, through the whole design process: design development, specification, presentations, renderings and site visits. You are treated as a product expert inside the company. The role is hybrid: normally 3 days in the office and 2 days remote, with Wednesday as the anchor day, plus extra office days during training.",
    responsibilities: [
      "Present and lead client tours, showroom tours and design meetings.",
      "Meet with the sales representative and the client to gather requirements, set the project timeline and develop the budget.",
      "Review RFP and bid specifications, and work with sales on value-engineering options and alternate solutions.",
      "Develop design concepts and space plans that meet client requirements, building codes, life safety codes and ADA requirements.",
      "Take field dimensions and prepare accurate base drawings and furniture inventories.",
      "Produce furniture plans in AutoCAD and/or Configura (CET), including 3Ds and elevations, and accurate furniture specifications.",
      "Develop colour schemes with material and finish selections within schedule and budget, and prepare installation plans."
    ],
    requirements: [
      "Bachelor's degree in interior design.",
      "Registered interior designer in the State of Illinois, or able to become registered.",
      "NCIDQ certification, or actively working toward it.",
      "Experience in the commercial contract furniture industry. Conceptual architectural or residential design alone does not meet the need.",
      "Experience with CET (Configura) for furniture plans and specifications, and AutoCAD.",
      "Some on-site work may require flu and DTaP vaccines."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "inside-sales-manager-mortgage-chicago",
    page: "/job-inside-sales-manager-mortgage-chicago",
    title: "Inside Sales Manager (Mortgage)",
    company: "Confidential employer",
    industry: "Mortgage lending",
    countries: ["United States"],
    location: "Chicago, IL (Hybrid)",
    tags: ["Hybrid", "Full-time", "Team leadership", "No visa sponsorship"],
    brief: "Lead a team of inside-sales Loan Officers in a consumer direct mortgage business and drive production, conversion and customer experience.",
    eligibility: "For candidates in or near Chicago, IL, or ready to relocate at their own cost (no relocation assistance). The employer does not offer visa sponsorship. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=inside-sales-manager-mortgage-chicago",
    overview: "A US mortgage company is hiring an Inside Sales Manager in Chicago. Reporting to the EVP, Inside Sales, you lead the company's consumer direct sales strategy and a team of Loan Officers. You are accountable for lead conversion, pipeline management, forecasting, workforce planning, customer experience and the development of your team. This is a hybrid role.",
    responsibilities: [
      "Prepare team sales forecasts from pipeline activity and report progress, variances and issues to the EVP, Inside Sales.",
      "Track the team against KPIs for production, conversion, profitability and customer experience, and coach Loan Officers to meet origination goals.",
      "Manage daily lead distribution and follow-up, review lead and borrower-journey metrics, and support a portfolio recapture target of at least 80%.",
      "Oversee call-centre operations: staffing forecasts, speed-to-lead, contact rates, call quality, call routing and appointment conversion.",
      "Recruit, coach and develop inside-sales Loan Officers, and run new-hire and ongoing training.",
      "Work with operations, underwriting, closing, compliance and marketing to improve cycle times, pull-through and the borrower experience.",
      "Help design sales compensation and incentive plans, run quality assurance on sales calls, and keep the team compliant with RESPA, HMDA and other lending rules."
    ],
    requirements: [
      "Bachelor's degree in business, finance or a related field, or equivalent experience with a high school diploma or GED.",
      "5+ years in mortgage sales and operations.",
      "3+ years managing people and leading teams, highly preferred.",
      "Proven record of managing inside sales teams and driving loan production.",
      "Strong knowledge of mortgage products, underwriting guidelines and regulations.",
      "Loan origination systems, CRM and sales technology tools, and MS Word, Excel and PowerPoint.",
      "Active NMLS license preferred."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "regional-sales-manager-western-us",
    page: "/job-regional-sales-manager-western-us",
    title: "Regional Sales Manager, Western US",
    company: "Confidential employer",
    industry: "Industrial machinery & machine tools",
    countries: ["United States"],
    location: "Remote, Western United States",
    tags: ["Remote", "Full-time", "About 70% travel", "US-based candidates"],
    brief: "Grow sales of technical manufacturing equipment across the Western US, managing existing accounts and winning new business.",
    eligibility: "For candidates based in the Western United States who can travel across CA, OR, WA, AZ, NV, ID and UT. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=regional-sales-manager-western-us",
    overview: "A supplier of highly technical manufacturing equipment and solutions is hiring a Regional Sales Manager for the Western United States. You manage existing customer relationships, find new business, and give consultative sales support across a large territory. This is a remote, home-office role with about 70% travel throughout California, Oregon, Washington, Arizona, Nevada, Idaho and Utah.",
    responsibilities: [
      "Build and run a strategic sales plan to grow revenue in the territory, and meet quarterly and annual sales goals.",
      "Manage and grow existing customer relationships while finding and winning new business.",
      "Follow up on leads from marketing campaigns, social media, trade shows and referrals.",
      "Keep accurate records of customer interactions, opportunities and account activity in the CRM, and write customer visit reports.",
      "Present products and solutions to customers, working with applications engineers and technical specialists during visits and demonstrations.",
      "Represent the company at trade shows, customer events and industry conferences across North America.",
      "Prepare quotations, proposals and sales documents, and manage your own travel and customer appointments."
    ],
    requirements: [
      "At least 5 years of outside sales experience.",
      "Proven ability to manage a sales territory on your own.",
      "Strong organisation, planning, time management and presentation skills.",
      "CRM systems and Microsoft Office (Outlook, Word, Excel, PowerPoint).",
      "Valid driver's license, valid passport, and willingness to travel about 70% of the time.",
      "Able to pass pre-employment drug screening, employment verification and background checks.",
      "Preferred: experience selling capital equipment, machine tools, cutting or carbide tooling, CNC equipment or industrial machinery; engineering, machining or technical application experience; an associate's or bachelor's degree in business, engineering or manufacturing technology."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "regional-sales-manager-great-lakes",
    page: "/job-regional-sales-manager-great-lakes",
    title: "Regional Sales Manager, Great Lakes",
    company: "Confidential employer",
    industry: "Industrial pumps & machinery",
    countries: ["United States"],
    location: "Remote, Great Lakes region",
    tags: ["Remote", "Full-time", "About 75% travel", "US-based candidates"],
    brief: "Grow sales of industrial pumps and control panels through distributors across the Great Lakes region.",
    eligibility: "For candidates based in the Great Lakes region of the United States (IN, KY, MI, OH, West PA, WV, West NY). The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=regional-sales-manager-great-lakes",
    overview: "A manufacturer of industrial pumps is hiring a Regional Sales Manager for its Great Lakes territory. You build and run the channel strategy for the region, manage existing distributors, and bring in new channel partners. This is a field role for someone who wins new business, not only maintains accounts.",
    responsibilities: [
      "Meet or exceed annual sales and orders growth for the region.",
      "Build channel sales strategies and key account plans for each partner, with annual goals and quotas.",
      "Support channel partners with applications knowledge, pricing, and technical and commercial quotations.",
      "Find gaps in regional coverage and sign and onboard new channel partners.",
      "Log calls and activities and manage the pipeline in HubSpot."
    ],
    requirements: [
      "7+ years of outside sales, preferably in pump manufacturing or distributor management.",
      "Experience selling submersible pumps, or closely related: slurry pumps, municipal or industrial pumping and their controls.",
      "Strong record of selling through distributors and channel partners in industrial B2B field sales.",
      "HubSpot or a similar CRM. Power BI and ERP software are a plus.",
      "About 75% travel in the region, usually 2 to 3 nights a week, and some international travel.",
      "Clean driving record. Bachelor's degree preferred."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "avp-inside-sales-manager-mortgage",
    page: "/job-avp-inside-sales-manager-mortgage",
    title: "AVP, Inside Sales Manager (Mortgage)",
    company: "Confidential employer",
    industry: "Mortgage lending",
    countries: ["United States"],
    location: "Remote, United States",
    tags: ["Remote", "Full-time", "Team leadership", "US-based candidates"],
    brief: "Lead a call-centre team of account executives originating mortgage loans, and drive loan production.",
    eligibility: "For candidates in the United States. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=avp-inside-sales-manager-mortgage",
    overview: "A US mortgage lender is hiring an AVP, Inside Sales Manager. You manage a team of Account Executives and Senior Account Executives who originate mortgage loans through a call-centre model. You drive loan production, improve lead conversion, coach the team and keep the work within lending regulations. Hands-on experience in business-purpose lending, especially Fix & Flip loans, is a priority.",
    responsibilities: [
      "Lead the sales team, set daily priorities and deliver the production targets set by senior leadership.",
      "Track prospecting, applications, funded loan volume, origination revenue and conversion for each person and the team.",
      "Run regular pipeline and production reviews, unblock stalled loans and drive timely funding.",
      "Coach originators on private lending products, borrower engagement, negotiation and closing.",
      "Support recruiting, onboarding and ongoing training for the team.",
      "Report on sales performance to senior leadership and keep the team compliant with mortgage lending rules."
    ],
    requirements: [
      "Bachelor's degree in business, finance or a related field, or equivalent experience.",
      "5+ years in mortgage sales and operations.",
      "3+ years managing people and leading teams, highly preferred.",
      "Proven record of managing inside sales teams and driving loan production.",
      "Strong knowledge of mortgage products, underwriting guidelines and regulatory requirements.",
      "Loan origination systems, CRM platforms, and MS Word, Excel and PowerPoint."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "outside-loan-officer-private-lending",
    page: "/job-outside-loan-officer-private-lending",
    title: "Outside Loan Officer, Private Lending (BPL / DSCR)",
    company: "Confidential employer",
    industry: "Private real estate lending",
    countries: ["United States"],
    location: "Remote, United States",
    tags: ["Remote", "Full-time", "Existing book of business", "US-based candidates"],
    brief: "Originate and close business-purpose real estate loans nationwide, building on your own investor relationships.",
    eligibility: "For candidates in the United States with an established book of business in private lending. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=outside-loan-officer-private-lending",
    overview: "A US private lender is hiring Outside Loan Officers nationwide. The role is for proven private lending, BPL and DSCR originators who already generate their own business, hold strong investor relationships and close at high volume. Company-provided leads add to your existing business. They do not replace it. You handle DSCR rental, Fix & Flip, bridge, ground-up construction and rental portfolio loans from first contact to funding.",
    responsibilities: [
      "Originate and manage DSCR, Fix & Flip, bridge, ground-up construction and other business-purpose loans through application, underwriting and closing.",
      "Build investor, sponsor and referral relationships to grow a national private lending platform.",
      "Convert company-generated, referral and self-sourced leads through timely outreach and disciplined follow-up.",
      "Assess borrower goals, credit, property cash flow, leverage and project feasibility, and recommend a financing structure.",
      "Work with operations, underwriting, processing and closing teams to fund loans efficiently.",
      "Meet monthly funded volume, revenue and production goals."
    ],
    requirements: [
      "2+ years of private lending or business-purpose real estate investment lending, with loan origination and direct-to-consumer sales results.",
      "Established investor relationships or a transferable book of business, strongly preferred.",
      "Strong knowledge of DSCR financing preferred. Fix & Flip, bridge, ground-up construction, rental portfolio and Non-QM experience is highly desirable.",
      "Able to evaluate financing scenarios, structure deals and manage a high-volume pipeline independently.",
      "Active NMLS licence preferred.",
      "High school diploma or GED required. Bachelor's degree in business or finance preferred."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
  {
    id: "director-of-sales-professional-staffing",
    page: "/job-director-of-sales-professional-staffing",
    title: "Director of Sales, Professional Staffing",
    company: "Confidential employer",
    industry: "Staffing & recruiting",
    countries: ["United States"],
    location: "Remote, United States",
    tags: ["Remote", "Full-time", "Individual contributor", "Must live in the US"],
    brief: "Win new enterprise and mid-market clients for professional staffing services. A senior sales role with no team to manage.",
    eligibility: "You must live in the United States. The application asks about your US work authorisation. The employer's name is shared with shortlisted candidates.",
    applyLink: "/apply?job=director-of-sales-professional-staffing",
    overview: "A US staffing company is hiring a Director of Sales for its fully remote national sales team. This is a senior individual-contributor role focused on new client acquisition and revenue. It is not a people-management position. You sell a managed service for direct-hire recruiting, plus direct hire and contingent staffing services, to enterprise and mid-sized organisations across the United States. The role is for a hunter with an established network in professional staffing.",
    responsibilities: [
      "Prospect and win new Fortune 1000 and mid-market clients.",
      "Own the full sales process, from first outreach and discovery to contract and client onboarding.",
      "Build and deliver a business-development plan for sustainable revenue growth.",
      "Handle complex sales cycles with decision-makers in talent acquisition, procurement, HR, operations and executive leadership.",
      "Meet or exceed sales and revenue targets.",
      "Represent the company at industry conferences, networking events and client meetings."
    ],
    requirements: [
      "10+ years of successful professional staffing sales, including IT, finance and accounting, engineering or other professional disciplines.",
      "Proven record of winning new mid-market and enterprise clients in professional staffing.",
      "An established network with talent acquisition, procurement, MSP and contingent workforce decision-makers.",
      "Experience is not mainly in healthcare or light-industrial staffing.",
      "Bachelor's degree as a minimum.",
      "Able to travel to industry conferences two or three times a year. Zoom, Dynamics CRM, Excel, PowerPoint and Outlook."
    ],
    compensation: "Shared with shortlisted candidates during screening."
  },
];
