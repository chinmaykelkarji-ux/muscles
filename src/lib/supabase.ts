import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

// Talks to the database as the signed-in person, so the
// database's own rules decide what they may see.
export const createSupabase = cache(async () => {
  const store = await cookies();
  return createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (cookies) => {
          try {
            cookies.forEach(({ name, value, options }) =>
              store.set(name, value, options),
            );
          } catch {
            // Pages cannot set cookies; src/proxy.ts already does it for them.
          }
        },
      },
    },
  );
});

export type Supabase = Awaited<ReturnType<typeof createSupabase>>;
