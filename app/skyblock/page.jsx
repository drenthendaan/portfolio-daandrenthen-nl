import Link from "next/link";
import data from "@/data/skyblock/gids.json";
import fairySouls from "@/data/skyblock/fairy-souls.json";
import Gids from "./_components/Gids";

export const metadata = {
  title: "SkyBlock gear-gids",
  description: "Welke gear je in Hypixel SkyBlock per skill kunt gebruiken, van beginner tot endgame, en wat je volgende upgrade is.",
};

export default function SkyblockPage() {
  return (
    <main className="sb-pagina">
      <header className="sb-kop">
        <p className="sb-kruimel">
          <Link href="/">daandrenthen.nl</Link> <span aria-hidden="true">/</span> skyblock
        </p>
        <h1>SkyBlock gear-gids</h1>
      </header>

      <Gids
        data={data}
        fairyTotaal={fairySouls.totaal}
        fairyEilanden={fairySouls.eilanden.map((e) => ({ id: e.id, aantal: e.souls.length }))}
      />
    </main>
  );
}
