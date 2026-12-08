/* Rezomeh: sample resumes (for demo + engine tests).
 * Weak: should score low and trigger the expected issues.
 * Strong: should score high.
 * UMD: browser global window.RESUMATO_SAMPLES, Node module.exports.
 */
(function (root) {
  "use strict";

  var WEAK = [
    "Ali Ahmadi",
    "Age: 28, Single, Male",
    "Email: mailto:ali.ahmadi@example.com",
    "Phone: 09123456789",
    "Address: Tehran, Iran",
    "Expected Salary: $3000 per month",
    "",
    "Employment",
    "",
    "Software Developer at ABC Company",
    "2021 - 2022",
    "- Responsible for developing web applications",
    "- Worked on backend services",
    "- Was responsible for database managment",
    "- Helped with testing and bug fixing",
    "- Did code reviews",
    "- Assisted team members",
    "- Maintained servers",
    "",
    "Junior Developer at XYZ Startup",
    "2020 - 2021",
    "- Responsible for frontend tasks",
    "- Worked on website",
    "- Did various tasks",
    "",
    "Skills",
    "JavaScript, TypeScript, Python, Java, React, Vue, Angular, Node.js, Django, Spring, Docker, Kubernetes, AWS, Azure, MySQL, PostgreSQL, MongoDB, Redis, HTML, CSS, Git, Linux, PHP, Go, Rust, C++, Flutter, SQL, GraphQL, REST, gRPC, Jenkins, Terraform, Kafka, RabbitMQ, Elasticsearch",
    "",
    "Education",
    "Bachelor of Computer Science, University of Tehran, 2020",
    "Master of Computer Science, Sharif University, 2022",
    "Diploma in Mathematics, 2016",
    "",
    "I am a passionate and hard-working team player with strong skills in many technologies. I have experience in developing applications and working with teams. I am a fast learner and detail-oriented person looking for new opportunities.",
    "",
    "For more information visit my LinkedIn profile at https://www.linkedin.com/in/ali-ahmadi-123456789 and my portfolio at https://example.com/very/long/url/to/my/portfolio/page/with/many/segments/that/should/be/a/hyperlink"
  ].join("\n");

  var STRONG = [
    "Your Name",
    "Front End Developer",
    "Iran. Tehran Province",
    "+98 0000000000 | test@gmail.com | Github.com/test | Linkedin.com/in/test",
    "",
    "WORK EXPERIENCE",
    "",
    "Front End Developer, Snapp!, Iran - Tehran",
    "Month Year - Present",
    "Snapp is the first and leading ride-hailing application in Iran with 48 Million users and 3 Million drivers and more than 3 Million rides per day, which is the largest and fastest-growing internet company in the Middle East.",
    "- Increased website performance, updated and implemented optimized layouts that met usability and performance requirements using React/Vue and Redux for integration and cross-browser compatibility.",
    "- Analyzed designs and increased website performance up to 60% to meet specific requirements, such as quick-loading with particular layouts and increasing user accessibility.",
    "- Crafted SEO strategy and intuitive interface for the site to achieve prominent ranking across search engines.",
    "- Wrote tests using Jest and React-testing-library, reviewed and tested customer-facing prototypes before deployment and applied best practice diagnostic techniques to verify usability.",
    "- Took charge of developing MVP and working overtime to ensure that it got completed by the deadline and completed 100% of deadlines ahead of schedule.",
    "",
    "Front End Developer, Company B, Iran - Tehran",
    "Month Year - Month Year",
    "Brief intro of the company (see company's about page on Linkedin, eg: Snapp!)",
    "- Managed full-cycle design tasks, handling all phases from developing to deploying while maintaining guidelines.",
    "- Trained new developers of the team to develop ongoing projects and maintain developed projects.",
    "- Completed full redesign of existing website to improve navigation, enhance visuals and strengthen search engine rankings.",
    "- Designed and prepared end-to-end product features in collaboration with UI/UX designers and stakeholders.",
    "- Reviewed code to validate structures and refactored the old-technology designs using modern tools for maintainability, functionality and optimization.",
    "",
    "Front End Developer, Company C, Iran - Tehran",
    "Month Year - Month Year",
    "Brief intro of the company (see company's about page on Linkedin, eg: Snapp!)",
    "- Enhanced the code quality of given projects and fixed significant issues based on customer needs.",
    "- Collected, defined and translated user requirements into project redesign and implementation plans.",
    "- Collaborated with teammates and researched customer needs for choosing the best technologies.",
    "- Revamped services to increase user experience and ease customers payment.",
    "- Translated the user requirements and mockups into fully functioning features using JavaScript, HTML/CSS and tested customer-facing prototypes before deployment.",
    "- Implemented fast and high-quality admin panels, government agencies and online shopping websites using React/Next.js.",
    "",
    "PERSONAL WORKS",
    "- Open Source Packages: A hook for optimizing/compressing images in React on top of the \"browser-image-compression\" package.",
    "",
    "SKILLS",
    "JavaScript, TypeScript, C++, React, Next.Js, Vue, jQuery, HTML, CSS, Sass, Tailwind, PostCss, Styled Components, Emotion, Jss, Git, Github, Axios, SWR, React-Query, Context API, Redux, RTK, Zustand, React-testing-library, Jest",
    "",
    "EDUCATION",
    "Bachelor of Computer Software Engineering at X University of technology, Month Year - Month Year"
  ].join("\n");

  var EXPORT = { WEAK: WEAK, STRONG: STRONG };

  if (typeof module !== "undefined" && module.exports) module.exports = EXPORT;
  root.RESUMATO_SAMPLES = EXPORT;
})(typeof window !== "undefined" ? window : globalThis);
