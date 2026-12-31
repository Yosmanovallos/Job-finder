import type { Occupation } from "./types.js";

// Banco grande, parte en inglés. Mismas reglas que es.ts.

export const EN: Occupation[] = [
  {
    key: "support", role: "Customer Support Agent", family: "servicio", lang: "en",
    study: "High School Diploma", skills: ["Freshdesk", "live chat", "Google Docs"],
    asks: [["customer support", 0], ["Freshdesk", 1], ["refunds", 2], ["help articles", 3]],
    traps: ["zendesk", "team lead", "sql", "churn"],
    facts: [
      { line: "Answer {45} customer emails a day for an online shoe store", good: ["Answer {45} customer emails a day for an online shoe store", "Reply to {45} customer emails daily for an online shoe store"],
        bad: [["resultado", "Resolve {45} customer emails a day for an online shoe store"], ["frecuencia", "Answer {45} customer emails an hour for an online shoe store"], ["objeto", "Answer {45} customer calls a day for an online shoe store"], ["resultado", "Answer {45} customer emails a day with high satisfaction"]] },
      { line: "Tag each case in Freshdesk and pass the hard ones to tier 2", good: ["Tag each case in Freshdesk and pass the hard ones to tier 2", "Tag cases in Freshdesk and escalate the hard ones to tier 2"],
        bad: [["alcance", "Resolve hard tier 2 cases in Freshdesk"], ["alcance", "Administer Freshdesk for tier 2"], ["herramienta", "Tag each case in Zendesk and pass the hard ones to tier 2"], ["union", "Pass each case in Freshdesk to tier 2"]] },
      { line: "Refunds up to {50} dollars without asking the manager", good: ["Issue refunds up to {50} dollars without asking the manager", "Handle refunds of up to {50} dollars without manager approval"],
        bad: [["nivel", "Issue refunds without manager approval"], ["alcance", "Approve refund policy up to {50} dollars"], ["frecuencia", "Issue refunds of {50} dollars a day"]] },
      { line: "Wrote {7} help articles that my manager edited", good: ["Wrote {7} help articles that my manager edited", "Wrote {7} help articles, edited by my manager"],
        bad: [["alcance", "Own the help center and wrote {7} articles"], ["resultado", "Wrote {7} help articles that reduced tickets"], ["alcance", "Edited {7} help articles for my manager"]] },
      { line: "My satisfaction score went from {84}% to {91}% last year", good: ["My satisfaction score went from {84}% to {91}% last year", "Satisfaction score went from {84}% to {91}% last year"],
        bad: [["todos", "The team's satisfaction score went from {84}% to {91}% last year"], ["causa", "Kept my satisfaction score between {84}% and {91}% last year"], ["tiempo", "My satisfaction score went from {84}% to {91}% in one month"]] },
      { line: "Helped train {3} new agents during their first week", good: ["Helped train {3} new agents during their first week", "Helped with the training of {3} new agents in their first week"],
        bad: [["alcance", "Trained {3} new agents during their first week"], ["alcance", "Led onboarding for {3} new agents"], ["frecuencia", "Helped train {3} new agents every week"]] }
    ]
  },
  {
    key: "va", role: "Virtual Assistant", family: "servicio", lang: "en",
    study: "Associate Degree in Business Administration", skills: ["Google Calendar", "Trello", "Google Sheets"],
    asks: [["calendar management", 0], ["travel booking", 1], ["bookkeeping", 2], ["Trello", 3]],
    traps: ["quickbooks", "executive assistant", "asana", "payroll"],
    facts: [
      { line: "Keep the calendars of {2} founders and move meetings when they clash", good: ["Keep the calendars of {2} founders and move meetings when they clash", "Manage the calendars of {2} founders and move meetings that clash"],
        bad: [["alcance", "Run the operations of {2} founders"], ["todos", "Keep the calendars and inboxes of {2} founders"], ["resultado", "Keep the calendars of {2} founders free of conflicts"], ["objeto", "Move {2} meetings when the founders' calendars clash"]] },
      { line: "Booked flights and hotels for {11} trips in 2024", good: ["Booked flights and hotels for {11} trips in 2024", "Booked {11} trips in 2024, flights and hotels"],
        bad: [["resultado", "Saved money on flights and hotels for {11} trips in 2024"], ["frecuencia", "Book flights and hotels for {11} trips a year"], ["sector", "Booked flights and hotels for {11} international trips in 2024"], ["alcance", "Set the travel policy for {11} trips in 2024"]] },
      { line: "Type receipts into a Google Sheet every Friday", good: ["Type receipts into a Google Sheet every Friday", "Enter receipts into a Google Sheet every Friday"],
        bad: [["metodo", "Do the bookkeeping in Google Sheets every Friday"], ["frecuencia", "Type receipts into a Google Sheet every day"], ["alcance", "Approve receipts in a Google Sheet every Friday"], ["herramienta", "Enter receipts into QuickBooks every Friday"]] },
      { line: "Move cards in Trello when a task is done", good: ["Move cards in Trello when a task is done", "Update Trello cards when a task is done"],
        bad: [["alcance", "Manage projects in Trello"], ["alcance", "Assign tasks in Trello to the team"], ["alcance", "Set up the team's Trello boards"]] },
      { line: "Basic Canva for birthday cards", good: ["Make birthday cards with basic Canva", "Use basic Canva for birthday cards"],
        bad: [["nivel", "Design marketing materials in Canva"], ["nivel", "Skilled in graphic design with Canva"], ["nivel", "Use Canva for design"]] },
      { line: "Worked with clients in {3} time zones", good: ["Worked with clients in {3} time zones", "Worked with clients across {3} time zones"],
        bad: [["objeto", "Worked with {3} clients in different time zones"], ["sector", "Worked with enterprise clients in {3} time zones"], ["alcance", "Managed client accounts in {3} time zones"]] }
    ]
  },
  {
    key: "analyst", role: "Data Analyst", family: "tecnologia", lang: "en",
    study: "B.S. in Statistics", skills: ["SQL", "Looker Studio", "Python"],
    asks: [["dashboards", 0], ["SQL", 1], ["Python", 2], ["A/B testing", 3]],
    traps: ["snowflake", "dbt", "machine learning", "airflow"],
    facts: [
      { line: "Built {6} dashboards in Looker Studio for the marketing team", good: ["Built {6} dashboards in Looker Studio for the marketing team", "Created {6} Looker Studio dashboards for the marketing team"],
        bad: [["herramienta", "Built {6} dashboards in Tableau for the marketing team"], ["todos", "Built {6} dashboards in Looker Studio for the marketing and sales teams"], ["resultado", "Built {6} Looker Studio dashboards that improved marketing decisions"], ["alcance", "Led the marketing team's {6} Looker Studio dashboards"]] },
      { line: "Write SQL queries on tables with up to {40} million rows", good: ["Write SQL queries on tables with up to {40} million rows", "Query tables of up to {40} million rows with SQL"],
        bad: [["nivel", "Write SQL queries on tables with {40} million rows"], ["alcance", "Optimize SQL queries on tables with up to {40} million rows"], ["alcance", "Design databases with up to {40} million rows"], ["nivel", "Write advanced SQL queries on tables with up to {40} million rows"]] },
      { line: "Some Python: scripts to clean CSV files", good: ["Wrote some Python scripts to clean CSV files", "Used some Python to clean CSV files"],
        bad: [["nivel", "Developed Python applications to clean CSV files"], ["metodo", "Built automated data pipelines in Python"], ["nivel", "Clean CSV files with advanced Python scripts"]] },
      { line: "Helped the lead analyst read the results of {4} A/B tests", good: ["Helped the lead analyst read the results of {4} A/B tests", "Helped the lead analyst interpret {4} A/B tests"],
        bad: [["alcance", "Designed {4} A/B tests with the lead analyst"], ["alcance", "Ran {4} A/B tests as lead analyst"], ["resultado", "Helped the lead analyst win {4} A/B tests"]] },
      { line: "Found that {12}% of orders had the wrong city", good: ["Found that {12}% of orders had the wrong city", "Found the wrong city in {12}% of orders"],
        bad: [["resultado", "Fixed the {12}% of orders that had the wrong city"], ["resultado", "Reduced orders with the wrong city by {12}%"], ["resultado", "Improved order accuracy by {12}%"]] },
      { line: "Share a weekly report with {3} managers", good: ["Share a weekly report with {3} managers", "Send {3} managers a weekly report"],
        bad: [["frecuencia", "Share a daily report with {3} managers"], ["objeto", "Share {3} weekly reports with managers"], ["alcance", "Advise {3} managers with a weekly report"]] }
    ]
  },
  {
    key: "frontend", role: "Frontend Developer", family: "tecnologia", lang: "en",
    study: "B.S. in Computer Science", skills: ["React", "TypeScript", "CSS"],
    asks: [["React", 0], ["accessibility", 1], ["unit tests", 2], ["code review", 4]],
    traps: ["angular", "kubernetes", "graphql", "react native"],
    facts: [
      { line: "Built the checkout page in React and TypeScript with {2} other developers", good: ["Built the checkout page in React and TypeScript with {2} other developers", "Developed the checkout page with {2} other developers, using React and TypeScript"],
        bad: [["alcance", "Led {2} developers building the checkout page in React and TypeScript"], ["todos", "Built the online store in React and TypeScript with {2} other developers"], ["herramienta", "Built the checkout page in React, TypeScript and Redux with {2} other developers"], ["resultado", "Built a high-converting checkout page in React and TypeScript"]] },
      { line: "Fixed {30} accessibility issues reported by an outside audit", good: ["Fixed {30} accessibility issues reported by an outside audit", "Fixed {30} accessibility issues that an outside audit reported"],
        bad: [["alcance", "Audited the site and fixed {30} accessibility issues"], ["metodo", "Made the site WCAG AA compliant by fixing {30} issues"], ["todos", "Fixed all accessibility issues reported by an outside audit"]] },
      { line: "Wrote unit tests; coverage went from {20}% to {65}%", good: ["Wrote unit tests; coverage went from {20}% to {65}%", "Wrote unit tests, and coverage went from {20}% to {65}%"],
        bad: [["todos", "Wrote unit and end-to-end tests; coverage went from {20}% to {65}%"], ["herramienta", "Wrote unit tests in Jest; coverage went from {20}% to {65}%"], ["objeto", "Wrote unit tests that cut bugs by {65}%"]] },
      { line: "The home page went from {5} to {2} seconds after I compressed the images", good: ["The home page went from {5} to {2} seconds after I compressed the images", "Compressed the images, and the home page went from {5} to {2} seconds"],
        bad: [["metodo", "Rewrote the home page, which went from {5} to {2} seconds"], ["todos", "The site went from {5} to {2} seconds after I compressed the images"], ["resultado", "Compressed the images and improved Core Web Vitals and SEO"]] },
      { line: "Review pull requests from one junior developer", good: ["Review pull requests from one junior developer", "Review a junior developer's pull requests"],
        bad: [["alcance", "Mentor junior developers and review their pull requests"], ["todos", "Review the team's pull requests"], ["alcance", "Manage one junior developer"]] },
      { line: "Learning Next.js in my free time", good: ["Learning Next.js in my free time", "Studying Next.js in my free time"],
        bad: [["nivel", "Build applications with Next.js"], ["nivel", "Experienced with Next.js"], ["nivel", "Built Next.js projects in my free time"]] }
    ]
  }
];
