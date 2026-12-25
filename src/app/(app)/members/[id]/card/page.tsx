import Link from "next/link";
import { notFound } from "next/navigation";
import qrcode from "qrcode-generator";
import { needGym } from "@/lib/gym";
import { isId } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";
import { PrintButton } from "./print-button";

export default async function Card({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const supabase = await createSupabase();
  const [gym, { data, error }] = await Promise.all([
    needGym(supabase),
    supabase.from("members").select("full_name, qr_token").eq("id", id).maybeSingle(),
  ]);
  if (error) throw error;
  if (!data) notFound();

  const qr = qrcode(0, "M");
  qr.addData(data.qr_token);
  qr.make();
  const size = qr.getModuleCount();
  let squares = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (qr.isDark(y, x)) squares += `M${x} ${y}h1v1h-1z`;
    }
  }

  return (
    <div className="space-y-5">
      <Link href={`/members/${id}`} className="back print:hidden">
        Back to member
      </Link>
      <div className="mx-auto w-72 rounded-xl border border-neutral-400 p-5 text-center print:mx-0">
        <p className="text-lg font-bold break-words">{gym.name}</p>
        {/* the white border around the code is needed for scanning */}
        <svg
          viewBox={`-4 -4 ${size + 8} ${size + 8}`}
          role="img"
          aria-label={`QR code of ${data.full_name}`}
          shapeRendering="crispEdges"
          className="w-full"
        >
          <path d={squares} fill="#000" />
        </svg>
        <p className="text-xl font-bold break-words">{data.full_name}</p>
      </div>
      <PrintButton />
    </div>
  );
}
