import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { Prices } from "@/lib/gym";
import { PLANS, showRupees, whatsappLink, type Plan } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";
import { JoinForm } from "./form";

type PublicGym = {
  name: string;
  address: string | null;
  phone: string | null;
  logo_path: string | null;
  opening_hours: string | null;
  photo_paths: string[];
} & Prices;

type Props = { params: Promise<{ slug: string }> };

const getGym = cache(async (slug: string) => {
  const supabase = await createSupabase();
  const { data, error } = await supabase.rpc("public_gym", { p_slug: slug });
  if (error) throw error;
  return (data as PublicGym[])[0] ?? null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const gym = await getGym((await params).slug);
  return gym
    ? { title: gym.name, description: gym.address ?? undefined }
    : { title: "Gym not found" };
}

export default async function PublicPage({ params }: Props) {
  const { slug } = await params;
  const gym = await getGym(slug);
  if (!gym) notFound();

  const files = (await createSupabase()).storage.from("gym-logos");
  const link = (path: string) => files.getPublicUrl(path).data.publicUrl;
  const plans = (Object.keys(PLANS) as Plan[]).flatMap((plan) => {
    const price = gym[`price_${plan}`];
    return price ? [{ plan, price }] : [];
  });

  return (
    <div className="space-y-8">
      <header className="flex items-center gap-4">
        {gym.logo_path && (
          <img src={link(gym.logo_path)} alt="" className="size-20 shrink-0 rounded-xl object-contain" />
        )}
        <h1 className="min-w-0 text-3xl font-bold break-words">{gym.name}</h1>
      </header>

      {gym.phone && (
        <a
          href={whatsappLink(gym.phone, `Hello, I want to know more about ${gym.name}.`)}
          target="_blank"
          rel="noreferrer"
          className="button"
        >
          WhatsApp us
        </a>
      )}

      {gym.photo_paths.length > 0 && (
        <div className="space-y-3">
          {gym.photo_paths.map((path, i) => (
            <img
              key={path}
              src={link(path)}
              alt={`${gym.name}, photo ${i + 1}`}
              loading={i === 0 ? undefined : "lazy"}
              className="w-full rounded-xl"
            />
          ))}
        </div>
      )}

      {gym.opening_hours && (
        <section>
          <h2 className="mb-2 text-xl font-bold">Timings</h2>
          <p className="break-words whitespace-pre-wrap">{gym.opening_hours}</p>
        </section>
      )}

      {plans.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl font-bold">Fees</h2>
          <dl className="rows">
            {plans.map(({ plan, price }) => (
              <div key={plan} className="flex justify-between py-3">
                <dt className="text-neutral-600">{PLANS[plan].label}</dt>
                <dd className="font-bold">{showRupees(price)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {gym.address && (
        <section>
          <h2 className="mb-2 text-xl font-bold">Address</h2>
          <p className="break-words whitespace-pre-wrap">{gym.address}</p>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${gym.name}, ${gym.address}`)}`}
            target="_blank"
            rel="noreferrer"
            className="back"
          >
            Open in Google Maps
          </a>
        </section>
      )}

      <section className="space-y-4 border-t border-neutral-200 pt-6">
        <h2 className="text-2xl font-bold">Join now</h2>
        <JoinForm
          slug={slug}
          plans={plans.length > 0 ? plans.map((p) => p.plan) : (Object.keys(PLANS) as Plan[])}
        />
      </section>
    </div>
  );
}
