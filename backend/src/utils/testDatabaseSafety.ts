function databaseIdentity(value: string, label: string): string {
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        throw new Error(`${label} must be a valid PostgreSQL connection URL`);
    }

    if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.pathname.slice(1)) {
        throw new Error(`${label} must identify a PostgreSQL database`);
    }

    // Passwords and connection options do not make a database isolated. Supabase
    // pooler project identity is commonly carried in the username, so include it.
    return [
        url.hostname.toLowerCase(),
        url.port || "5432",
        decodeURIComponent(url.pathname.slice(1)),
        decodeURIComponent(url.username),
    ].join("|");
}

export function assertDedicatedTestDatabase(env: NodeJS.ProcessEnv): void {
    if (env.RUN_DATABASE_TESTS !== "1" || !env.TEST_DATABASE_URL) {
        throw new Error("Set RUN_DATABASE_TESTS=1 and TEST_DATABASE_URL to a dedicated migrated test database");
    }

    if (env.DATABASE_URL && databaseIdentity(env.TEST_DATABASE_URL, "TEST_DATABASE_URL") === databaseIdentity(env.DATABASE_URL, "DATABASE_URL")) {
        throw new Error("TEST_DATABASE_URL must identify a different database from DATABASE_URL");
    }
}
