"""
Deterministic generator for a realistic, diverse, duplicate-free resume dataset
for multi-class career role classification. Includes varied resume layouts,
title-free student/graduate resumes, and overlapping cross-domain technologies
so TF-IDF + Logistic Regression learns genuine skill & project signals.
"""

from pathlib import Path
import random
import pandas as pd

ROLE_PROFILES = {
    "Java Backend Developer": {
        "titles": [
            "Java Backend Engineer", "Backend Software Developer", "Spring Boot Engineer",
            "Software Engineer", "Systems Developer"
        ],
        "core_clusters": [
            ["Java", "Spring Boot", "Spring Security", "REST API", "PostgreSQL", "Maven", "JUnit"],
            ["Core Java", "Hibernate", "JPA", "MySQL", "Microservices", "Kafka", "Docker"],
            ["Java 17", "Spring MVC", "Spring Data JPA", "SQL", "Redis", "Gradle", "Mockito"],
        ],
        "projects": [
            "architected multi-tenant billing microservices handling 12k requests per minute with zero downtime",
            "built OAuth2/JWT secured RESTful services and optimized slow PostgreSQL join queries by 45%",
            "developed event-driven order fulfillment pipelines using Apache Kafka and Redis distributed caching",
            "implemented automated integration tests with JUnit 5 and Mockito achieving 88% service coverage",
            "migrated monolithic legacy modules into Spring Boot services containerized with Docker",
            "designed thread-safe inventory reservation endpoints in Java 17 backed by Hibernate and MySQL",
        ],
        "cross_skills": ["Git", "SQL", "Docker", "CI/CD", "Linux", "Agile", "Swagger", "REST API"],
    },
    "Full Stack Developer": {
        "titles": [
            "Full Stack Web Developer", "MERN / PERN Stack Engineer", "Full Stack Software Engineer",
            "Web Application Developer", "Product Engineer"
        ],
        "core_clusters": [
            ["JavaScript", "TypeScript", "React", "Node.js", "Express", "PostgreSQL", "Tailwind CSS"],
            ["React", "Next.js", "Node.js", "MongoDB", "REST API", "HTML5", "CSS3"],
            ["JavaScript", "React Hooks", "Redux", "Express.js", "SQL", "Docker", "Git"],
        ],
        "projects": [
            "built an end-to-end SaaS collaboration platform with React frontend, Express APIs, and PostgreSQL",
            "designed responsive user dashboards and integrated payment gateway webhooks cleanly",
            "implemented server-side pagination, RBAC middleware, and real-time WebSocket notifications",
            "created reusable UI component libraries in Tailwind CSS and optimized Vite bundle performance",
            "shipped full-stack CRUD workflows with automated API validation and relational schema migrations",
            "built an interactive project portal combining Next.js server rendering with MongoDB and Node.js",
        ],
        "cross_skills": ["Git", "REST API", "Docker", "AWS", "Jest", "Agile", "SQL", "TypeScript"],
    },
    "Software Tester": {
        "titles": [
            "QA Automation Engineer", "Software Test Engineer", "SDET",
            "Quality Assurance Analyst", "Software Tester"
        ],
        "core_clusters": [
            ["Manual Testing", "Selenium WebDriver", "Test Cases", "JIRA", "Bug Tracking", "SQL"],
            ["Automation Testing", "Playwright", "Cypress", "API Testing", "Postman", "Regression Testing"],
            ["TestNG", "JUnit", "Selenium", "Rest Assured", "Smoke Testing", "CI/CD"],
        ],
        "projects": [
            "authored 350+ functional, regression, and boundary test cases across web and checkout flows",
            "built cross-browser UI test automation suites in Selenium and Playwright integrated into Jenkins CI",
            "validated 80+ REST API endpoints in Postman and Rest Assured for schema and status compliance",
            "logged reproducible defect reports in JIRA with network traces and SQL database verification queries",
            "reduced post-release production defects by 38% through structured smoke and sanity test gates",
            "maintained end-to-end Cypress regression suites running automatically on pull requests",
        ],
        "cross_skills": ["Git", "SQL", "Java", "Python", "CI/CD", "Agile", "Linux", "Postman"],
    },
    "Data Analyst": {
        "titles": [
            "Data Analyst", "Business Intelligence Analyst", "Product Data Analyst",
            "Analytics Specialist", "Reporting Analyst"
        ],
        "core_clusters": [
            ["SQL", "Microsoft Excel", "Power BI", "Tableau", "Data Visualization", "Statistics"],
            ["Python", "Pandas", "NumPy", "PostgreSQL", "Data Cleaning", "KPI Reporting"],
            ["SQL", "Looker", "A/B Testing", "Pivot Tables", "ETL", "Hypothesis Testing"],
        ],
        "projects": [
            "designed executive Power BI and Tableau dashboards tracking ARR, churn, and cohort retention",
            "wrote complex SQL window functions and CTEs across 15M+ transaction rows for weekly reporting",
            "cleaned messy survey and CRM datasets in Python Pandas and automated Excel pivot reporting",
            "conducted A/B experiment significance testing to evaluate onboarding funnel conversion improvements",
            "built automated ETL reporting pipelines surfacing regional revenue anomalies to finance leadership",
            "analyzed customer segmentation funnels and presented quarterly insights in Tableau and Excel",
        ],
        "cross_skills": ["Python", "PostgreSQL", "Git", "Statistics", "Data Visualization", "Reporting", "ETL"],
    },
    "Python Developer": {
        "titles": [
            "Python Backend Developer", "Python Software Engineer", "Django / FastAPI Developer",
            "Backend Automation Engineer", "Python API Engineer"
        ],
        "core_clusters": [
            ["Python", "Django", "Django REST Framework", "PostgreSQL", "Celery", "Redis"],
            ["Python3", "FastAPI", "SQLAlchemy", "AsyncIO", "Pytest", "Docker"],
            ["Python", "Flask", "REST API", "SQL", "Linux", "Unittest", "Git"],
        ],
        "projects": [
            "developed asynchronous FastAPI backend microservices with Pydantic validation and SQLAlchemy ORM",
            "built background task queues using Celery and Redis for scheduled PDF and email batch processing",
            "implemented Django REST Framework APIs with token authentication and role-based permissions",
            "wrote comprehensive Pytest fixtures and integration test suites reaching 91% backend coverage",
            "automated Linux server data ingestion scripts and deployed containerized Python services on AWS",
            "created Flask webhook handlers and PostgreSQL migration pipelines for internal billing workflows",
        ],
        "cross_skills": ["Git", "Docker", "PostgreSQL", "REST API", "CI/CD", "Linux", "SQL"],
    },
    "Machine Learning Engineer": {
        "titles": [
            "Machine Learning Engineer", "Applied AI Engineer", "NLP Engineer",
            "Data Scientist", "AI Modeling Engineer"
        ],
        "core_clusters": [
            ["Python", "Scikit-learn", "Pandas", "NumPy", "Feature Engineering", "TF-IDF"],
            ["PyTorch", "TensorFlow", "Deep Learning", "NLP", "Transformers", "MLflow"],
            ["Machine Learning", "Classification", "Cross-Validation", "FastAPI", "Docker", "Statistics"],
        ],
        "projects": [
            "trained TF-IDF and Logistic Regression text classification models with stratified cross-validation",
            "built end-to-end NLP pipelines for document embeddings, semantic search, and RAG retrieval scoring",
            "engineered tabular features and tuned gradient boosting and neural models tracked in MLflow",
            "deployed low-latency PyTorch inference APIs behind FastAPI and Docker with drift monitoring",
            "evaluated precision, recall, F1-score, and ROC-AUC on held-out test sets to prevent data leakage",
            "fine-tuned transformer embeddings and evaluated retrieval ranking quality across domain benchmarks",
        ],
        "cross_skills": ["Python", "SQL", "Git", "Docker", "FastAPI", "Statistics", "Linux"],
    },
    "DevOps Cloud Engineer": {
        "titles": [
            "DevOps Engineer", "Cloud Infrastructure Engineer", "Site Reliability Engineer",
            "Platform Engineer", "Cloud Specialist"
        ],
        "core_clusters": [
            ["Docker", "Kubernetes", "Terraform", "AWS", "CI/CD", "Linux"],
            ["GitHub Actions", "Jenkins", "Helm", "Prometheus", "Grafana", "Bash"],
            ["AWS", "EC2", "S3", "EKS", "Nginx", "Ansible", "Monitoring"],
        ],
        "projects": [
            "provisioned multi-environment AWS VPC and EKS clusters reproducibly using Terraform modules",
            "built zero-downtime CI/CD pipelines in GitHub Actions and Jenkins with automated container scanning",
            "deployed Prometheus and Grafana observability dashboards alerting on P99 latency and pod restarts",
            "hardened Linux production hosts, configured Nginx reverse proxies, and automated backups via Bash",
            "orchestrated microservice deployments across Kubernetes namespaces with Helm charts and autoscaling",
            "automated configuration management across staging and production fleets using Ansible and Docker",
        ],
        "cross_skills": ["Git", "Python", "Linux", "Docker", "SQL", "Bash", "Monitoring"],
    },
    "Frontend React Developer": {
        "titles": [
            "Frontend Developer", "React UI Engineer", "UI Software Engineer",
            "Frontend JavaScript Developer", "TypeScript React Developer"
        ],
        "core_clusters": [
            ["React", "TypeScript", "JavaScript", "Tailwind CSS", "HTML5", "CSS3"],
            ["React Hooks", "Next.js", "Redux Toolkit", "Vite", "Responsive Design", "REST API"],
            ["React", "Jest", "React Testing Library", "Accessibility", "WCAG", "GraphQL"],
        ],
        "projects": [
            "crafted accessible, mobile-first React interfaces with Tailwind CSS and WCAG 2.1 compliance",
            "reduced First Contentful Paint by 42% through Vite code splitting and memoized component rendering",
            "implemented complex multi-step forms, state management with Redux Toolkit, and GraphQL queries",
            "built interactive UI charts and design system components in TypeScript and CSS3",
            "wrote unit and component interaction tests using Jest and React Testing Library",
            "converted Figma prototypes into pixel-accurate Next.js pages with responsive layouts",
        ],
        "cross_skills": ["Git", "REST API", "Figma", "JavaScript", "Agile", "Node.js", "CSS"],
    },
}

EXPERIENCE_LEVELS = [
    ("Entry-Level", "1 year"),
    ("Junior", "2 years"),
    ("Mid-Level", "3.5 years"),
    ("Experienced", "5 years"),
    ("Senior", "7+ years"),
]

EDUCATION_OPTIONS = [
    "B.Tech in Computer Science",
    "B.E. in Information Technology",
    "M.Sc. in Computer Applications",
    "B.S. in Software Engineering",
    "M.Tech in Data & Computing",
    "B.Sc. in Computer Science",
]

INTROS_WITH_TITLE = [
    "Results-driven {title} with {years} of hands-on experience delivering reliable software systems.",
    "Detail-oriented {title} ({level}, {years}) specializing in scalable architecture and clean delivery.",
    "Passionate {title} with {years} of experience collaborating with cross-functional product teams.",
]

INTROS_TITLE_FREE = [
    "Computer science graduate ({years} internship and project experience) focused on building production systems.",
    "Software practitioner with {years} of practical experience across engineering sprints, code reviews, and delivery.",
    "Technical specialist with {years} of experience designing, testing, and maintaining real-world applications.",
]


NEIGHBOR_OVERLAP = {
    "Java Backend Developer": ["Spring Boot", "Microservices", "REST API", "SQL", "Docker", "Java"],
    "Full Stack Developer": ["React", "JavaScript", "Node.js", "TypeScript", "SQL", "Tailwind CSS"],
    "Software Tester": ["Selenium", "JUnit", "Postman", "SQL", "CI/CD", "Java"],
    "Data Analyst": ["Python", "Pandas", "SQL", "Statistics", "Power BI", "Excel"],
    "Python Developer": ["Python", "FastAPI", "SQL", "Pandas", "Docker", "Pytest"],
    "Machine Learning Engineer": ["Python", "Pandas", "FastAPI", "Docker", "SQL", "Statistics"],
    "DevOps Cloud Engineer": ["Docker", "Linux", "CI/CD", "Python", "AWS", "Bash"],
    "Frontend React Developer": ["React", "JavaScript", "TypeScript", "HTML5", "CSS3", "REST API"],
}

NEIGHBOR_MAP = {
    "Java Backend Developer": ["Full Stack Developer", "Software Tester"],
    "Full Stack Developer": ["Frontend React Developer", "Java Backend Developer"],
    "Software Tester": ["Java Backend Developer", "Python Developer"],
    "Data Analyst": ["Machine Learning Engineer", "Python Developer"],
    "Python Developer": ["Machine Learning Engineer", "Data Analyst"],
    "Machine Learning Engineer": ["Data Analyst", "Python Developer"],
    "DevOps Cloud Engineer": ["Python Developer", "Java Backend Developer"],
    "Frontend React Developer": ["Full Stack Developer"],
}


def generate_dataset(samples_per_role: int = 60, seed: int = 42) -> pd.DataFrame:
    rng = random.Random(seed)
    rows = []
    seen_texts = set()

    for role, cfg in ROLE_PROFILES.items():
        created = 0
        attempts = 0
        while created < samples_per_role and attempts < samples_per_role * 25:
            attempts += 1
            title = rng.choice(cfg["titles"])
            level, years = rng.choice(EXPERIENCE_LEVELS)
            edu = rng.choice(EDUCATION_OPTIONS)

            # 45% of resumes omit explicit role title so classifier relies on genuine skills/projects
            if rng.random() < 0.45:
                intro = rng.choice(INTROS_TITLE_FREE).format(years=years)
            else:
                intro = rng.choice(INTROS_WITH_TITLE).format(title=title, level=level, years=years)

            cluster_a = rng.choice(cfg["core_clusters"])
            cluster_b = rng.choice(cfg["core_clusters"])
            is_hybrid = rng.random() < 0.25
            core_k = rng.randint(2, 4) if is_hybrid else rng.randint(4, len(cluster_a))
            selected_core = list(dict.fromkeys(
                rng.sample(cluster_a, k=min(len(cluster_a), core_k))
                + rng.sample(cluster_b, k=rng.randint(1, 3))
            ))
            selected_cross = rng.sample(cfg["cross_skills"], k=rng.randint(2, 4))

            # Inject realistic neighboring-role skills/projects on hybrid resumes
            extra_proj = None
            if is_hybrid:
                neighbor = rng.choice(NEIGHBOR_MAP[role])
                selected_cross.extend(rng.sample(NEIGHBOR_OVERLAP[neighbor], k=rng.randint(2, 4)))
                extra_proj = rng.choice(ROLE_PROFILES[neighbor]["projects"])

            all_skills = list(dict.fromkeys(selected_core + selected_cross))
            rng.shuffle(all_skills)

            proj_1, proj_2 = rng.sample(cfg["projects"], k=2)
            if extra_proj:
                proj_2 = extra_proj

            layout = rng.choice([
                (
                    f"Profile: {intro} Education: {edu}. "
                    f"Skills: {', '.join(all_skills)}. "
                    f"Experience: {proj_1}. Also {proj_2}."
                ),
                (
                    f"CORE COMPETENCIES: {', '.join(all_skills)}. "
                    f"WORK HIGHLIGHTS: Successfully {proj_1}; {proj_2}. "
                    f"BACKGROUND: {intro} Degree: {edu}."
                ),
                (
                    f"{intro} Academic background: {edu}. "
                    f"Projects delivered: (1) {proj_1} (2) {proj_2}. "
                    f"Tools & Stack: {', '.join(all_skills)}."
                ),
            ])

            if layout in seen_texts:
                continue
            seen_texts.add(layout)
            rows.append({"resume_text": layout, "category": role})
            created += 1

    df = pd.DataFrame(rows).sample(frac=1.0, random_state=seed).reset_index(drop=True)
    return df


if __name__ == "__main__":
    out_path = Path(__file__).resolve().parent / "career_resumes_dataset.csv"
    df = generate_dataset(samples_per_role=60, seed=42)
    df.to_csv(out_path, index=False)
    print(f"Generated {len(df)} unique rows across {df['category'].nunique()} categories -> {out_path}")
    print(df["category"].value_counts())
