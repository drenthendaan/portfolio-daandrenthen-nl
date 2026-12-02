import { KUUDRA, romeins } from "@/lib/skyblock/regels.mjs";

/** De levels die bij een spoor horen, als korte regel ("Mining 7 · HotM 1"). */
export function relevanteLevels(spoorId, v) {
  const s = v.skills;
  switch (spoorId) {
    case "combat":
      return `Combat ${s.combat}${v.kuudra ? ` · Kuudra ${KUUDRA[v.kuudra]}` : ""}`;
    case "slayers": {
      const delen = Object.entries(v.slayer)
        .filter(([, n]) => n > 0)
        .map(([k, n]) => `${k.charAt(0).toUpperCase()}${k.slice(1)} ${n}`);
      return delen.length ? delen.join(" · ") : "Nog geen slayers";
    }
    case "dungeons":
      return `Catacombs ${v.cata}${v.mm ? ` · M${v.mm}` : v.floor ? ` · Floor ${romeins(v.floor)}` : ""}`;
    case "mining":
      return `Mining ${s.mining} · HotM ${v.hotm}`;
    case "farming":
      return `Farming ${s.farming}${v.garden ? ` · Garden ${v.garden}` : ""}`;
    case "foraging":
      return `Foraging ${s.foraging}`;
    case "fishing":
      return `Fishing ${s.fishing}`;
    case "hunting":
      return `Hunting ${s.hunting}`;
    default:
      return "";
  }
}
