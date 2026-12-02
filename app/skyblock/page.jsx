import Link from "next/link";
import data from "@/data/skyblock/gids.json";
import Gids from "./_components/Gids";

export const metadata = {
  title: "SkyBlock gear-gids",
  description: "Welke gear je in Hypixel SkyBlock per skill kunt gebruiken, van beginner tot endgame, en wat je volgende upgrade is.",
};

const datum = (iso) =>
  new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" }).format(new Date(iso));

export default function SkyblockPage() {
  const { bronnen } = data.meta;
  return (
    <main className="sb-pagina">
      <header className="sb-kop">
        <p className="sb-kruimel">
          <Link href="/">daandrenthen.nl</Link> <span aria-hidden="true">/</span> skyblock
        </p>
        <h1>SkyBlock gear-gids</h1>
        <p className="sb-lede">Wat je nu kunt gebruiken, en wat je volgende upgrade is.</p>
      </header>

      <Gids data={data} />

      <footer className="sb-voet">
        <h2>Bronnen</h2>
        <ul>
          <li>
            <a href={bronnen.neu.url}>NotEnoughUpdates-REPO</a>: items, recepten, shops, drops, pets.{" "}
            <span className="sb-voet-datum">
              Commit <code>{bronnen.neu.commit.slice(0, 7)}</code> van {datum(bronnen.neu.datum)}.
            </span>
          </li>
          <li>
            <a href="https://api.hypixel.net/">Hypixel API</a> (<code>resources/skyblock/items</code>): eisen, stats en
            museum-fases. <span className="sb-voet-datum">Bijgewerkt {datum(bronnen.hypixel.datum)}.</span>
          </li>
          <li>
            <a href={bronnen.wiki.url}>Hypixel SkyBlock Wiki</a>: aanvullende bronnen en upgradepaden.{" "}
            <span className="sb-voet-datum">Opgehaald {datum(bronnen.wiki.datum)}.</span>
          </li>
          <li>
            Ophalen van je levels: <a href="https://api.soopy.dev">Soopy API</a> (skills en slayers) of, met een sleutel,
            de Hypixel API. Alleen op jouw verzoek, en alleen in je eigen browser bewaard.
          </li>
        </ul>
        <p>
          Volgorde en aanraders zijn een eigen keuze, onderbouwd met de eisen en upgradepaden uit deze bronnen. Uitleg is
          opgebouwd uit dezelfde data; teksten tussen aanhalingstekens komen letterlijk uit de game. Rift-items en
          cosmetics staan er bewust niet in. Geen officiële Hypixel-site.
        </p>
        <p className="sb-voet-datum">Gegenereerd op {datum(data.meta.gebouwd)}.</p>
      </footer>
    </main>
  );
}
