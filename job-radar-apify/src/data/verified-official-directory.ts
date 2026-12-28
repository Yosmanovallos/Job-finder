// Generated from data/verified-official-portals-co.json and data/independent-multinational-seeds.json.
// Browser- and SSR-safe: zero node:* or src/direct/* imports.
import { companyKey, foldName, isPlaceholderKey } from "../lib/company-key.js";

export type VerifiedPortalMode = "connector" | "link_only" | "unsupported";

export interface VerifiedOfficialPortalEntry {
  key: string;
  company: string;
  portalUrl: string;
  portalMode: VerifiedPortalMode;
}

export interface MergedOfficialCompanyItem {
  company: string;
  count: number;
  portalUrl: string | null;
  portalMode: "active" | VerifiedPortalMode;
}

export const VERIFIED_OFFICIAL_PORTALS_CO: readonly VerifiedOfficialPortalEntry[] = [
  {
    "key": "1doc3",
    "company": "1doc3",
    "portalUrl": "https://creyentes1doc3.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "360dialoggmbh",
    "company": "360dialog GmbH",
    "portalUrl": "https://jobs.workable.com/company/bUvMhorvzzb9HBos8bM6n8/jobs-at-360dialog-gmbh",
    "portalMode": "connector"
  },
  {
    "key": "365scores",
    "company": "365Scores",
    "portalUrl": "https://www.comeet.com/jobs/365scores/B3.006",
    "portalMode": "unsupported"
  },
  {
    "key": "3yhealth",
    "company": "3Y Health",
    "portalUrl": "https://jobs.ashbyhq.com/3y-health",
    "portalMode": "connector"
  },
  {
    "key": "5ca",
    "company": "5CA",
    "portalUrl": "https://job-boards.greenhouse.io/5ca?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "8am",
    "company": "8am",
    "portalUrl": "https://job-boards.greenhouse.io/affinipay1?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "99minutos",
    "company": "99minutos Colombia",
    "portalUrl": "https://99minutoscolombia.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "alacartesolutions",
    "company": "A La C.A.R.T.E. Solutions",
    "portalUrl": "https://apply.workable.com/a-la-carte-solutions/",
    "portalMode": "connector"
  },
  {
    "key": "ayt",
    "company": "A Y T",
    "portalUrl": "https://peoplenet.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "abb",
    "company": "ABB",
    "portalUrl": "https://careers.abb/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "abbott",
    "company": "Abbott",
    "portalUrl": "https://abbott.wd5.myworkdayjobs.com/abbottcareers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "abbvie",
    "company": "AbbVie",
    "portalUrl": "https://jobs.smartrecruiters.com/AbbVie?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "abelardoyepes",
    "company": "Abelardoyepes",
    "portalUrl": "https://abelardoyepes.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "able",
    "company": "Able",
    "portalUrl": "https://job-boards.greenhouse.io/able?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "accenture",
    "company": "Accenture Colombia",
    "portalUrl": "https://accenture.wd103.myworkdayjobs.com/AccentureCareers?locationCountry=e8106cd6a3534f2dba6fdee2d41db89d",
    "portalMode": "connector"
  },
  {
    "key": "accommodationsplusinternational",
    "company": "Accommodations Plus International",
    "portalUrl": "https://ats.rippling.com/accommodations-plus-international/jobs",
    "portalMode": "connector"
  },
  {
    "key": "accor",
    "company": "Accor",
    "portalUrl": "https://jobs.smartrecruiters.com/accor?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "aciworldwide",
    "company": "ACI Worldwide",
    "portalUrl": "https://ebwg.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "acronis",
    "company": "Acronis",
    "portalUrl": "https://acronis.wd502.myworkdayjobs.com/acronis_careers",
    "portalMode": "connector"
  },
  {
    "key": "acumen",
    "company": "Acumen",
    "portalUrl": "https://job-boards.greenhouse.io/acumen?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "acuristhemergermarketgroup",
    "company": "Acuris / The Mergermarket Group",
    "portalUrl": "https://jobs.jobvite.com/themergermarketgroup/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "adaptiveteams",
    "company": "Adaptive Teams",
    "portalUrl": "https://adaptiveteams.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "addi",
    "company": "Addi",
    "portalUrl": "https://jobs.ashbyhq.com/addi",
    "portalMode": "connector"
  },
  {
    "key": "adistec",
    "company": "Adistec Colombia S.A.S.",
    "portalUrl": "https://adistec.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "admios",
    "company": "Admios",
    "portalUrl": "https://job-boards.greenhouse.io/admios?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "adobe",
    "company": "Adobe",
    "portalUrl": "https://adobe.wd5.myworkdayjobs.com/external_experienced",
    "portalMode": "unsupported"
  },
  {
    "key": "adoreal",
    "company": "Adoreal",
    "portalUrl": "https://apply.workable.com/adoreal/",
    "portalMode": "connector"
  },
  {
    "key": "adsmurai",
    "company": "Adsmurai",
    "portalUrl": "https://adsmurai.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "advancio",
    "company": "Advancio",
    "portalUrl": "https://advanc.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "aecom",
    "company": "AECOM Colombia",
    "portalUrl": "https://aecom.jobs/locations/col/jobs/",
    "portalMode": "unsupported"
  },
  {
    "key": "aes",
    "company": "AES Colombia",
    "portalUrl": "https://aes.wd1.myworkdayjobs.com/AES_COLOMBIA?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "agency",
    "company": "Agency",
    "portalUrl": "https://job-boards.greenhouse.io/agency?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "agent",
    "company": "Agent",
    "portalUrl": "https://jobs.ashbyhq.com/Agent",
    "portalMode": "connector"
  },
  {
    "key": "agenticdream",
    "company": "Agentic Dream",
    "portalUrl": "https://agenticdream.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "agentify",
    "company": "Agentify",
    "portalUrl": "https://agentify.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "agileengine",
    "company": "AgileEngine",
    "portalUrl": "https://agileengine.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "agilityio",
    "company": "AgilityIO",
    "portalUrl": "https://jobs.ashbyhq.com/agility.io",
    "portalMode": "connector"
  },
  {
    "key": "agropecuariaaliar",
    "company": "AGROPECUARIA ALIAR S.A.",
    "portalUrl": "https://www.magneto365.com/co/empresas/agropecuaria-aliar-la-fazenda/empleos",
    "portalMode": "connector"
  },
  {
    "key": "aguayo",
    "company": "Aguayo",
    "portalUrl": "https://jobs.smartrecruiters.com/Aguayo?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ahumadostoto",
    "company": "AHUMADOS TOTO S.A.S.",
    "portalUrl": "https://ahumadostoto.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "aidigital",
    "company": "AI Digital",
    "portalUrl": "https://aidigital.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "aig",
    "company": "AIG",
    "portalUrl": "https://aig.wd1.myworkdayjobs.com/aig?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "aimpointdigital",
    "company": "Aimpoint Digital",
    "portalUrl": "https://aimpoint-digital.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "airproducts",
    "company": "Air Products",
    "portalUrl": "https://airproducts.wd5.myworkdayjobs.com/AP0001?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "airplanoperadoradeaeropuertoscentronorte",
    "company": "Airplan (Operadora de Aeropuertos Centro Norte)",
    "portalUrl": "https://www.magneto365.com/co/empresas/airplan/empleos",
    "portalMode": "connector"
  },
  {
    "key": "airtm",
    "company": "Airtm",
    "portalUrl": "https://jobs.lever.co/airtm",
    "portalMode": "connector"
  },
  {
    "key": "ajcgroup",
    "company": "AJC Group",
    "portalUrl": "https://ajcgroup.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "alarmcom",
    "company": "Alarm.com",
    "portalUrl": "https://job-boards.greenhouse.io/alarmcom?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "albertoalvarez",
    "company": "Alberto Álvarez",
    "portalUrl": "https://albertoalvarezhr.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "alcachofa",
    "company": "Alcachofa",
    "portalUrl": "https://join.com/companies/alcachofa",
    "portalMode": "unsupported"
  },
  {
    "key": "aleph",
    "company": "Aleph",
    "portalUrl": "https://jobs.lever.co/aleph",
    "portalMode": "connector"
  },
  {
    "key": "alfonzorivascia",
    "company": "Alfonzo Rivas & Cía",
    "portalUrl": "https://alfonzorivas.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "algaecal",
    "company": "AlgaeCal",
    "portalUrl": "https://jobs.workable.com/company/5VGs1f7dqfEFJQyb45Nbsw/jobs-at-algaecal",
    "portalMode": "connector"
  },
  {
    "key": "aliaddo",
    "company": "Aliaddo",
    "portalUrl": "https://aliaddo.freshteam.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "aliancers",
    "company": "Aliancers",
    "portalUrl": "https://aliancers.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "alianzafarmaceutica",
    "company": "Alianza Farmaceutica",
    "portalUrl": "https://alianzafarmaceutica.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "alianzateam",
    "company": "Alianza Team",
    "portalUrl": "https://alianzateamcolombia.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "alkomprar",
    "company": "Alkomprar",
    "portalUrl": "https://www.magneto365.com/co/empresas/alkomprar/empleos",
    "portalMode": "connector"
  },
  {
    "key": "alkostoktronix",
    "company": "Alkosto / Ktronix",
    "portalUrl": "https://www.magneto365.com/co/empresas/alkosto-ktronix/empleos",
    "portalMode": "connector"
  },
  {
    "key": "allego",
    "company": "Allego",
    "portalUrl": "https://job-boards.greenhouse.io/allego?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "alliancebioversityinternationalciat",
    "company": "Alliance Bioversity International & CIAT",
    "portalUrl": "https://alliancebioversityciat.org/careers",
    "portalMode": "unsupported"
  },
  {
    "key": "allianz",
    "company": "Allianz Colombia",
    "portalUrl": "https://careers.allianz.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "alliedglobal",
    "company": "Allied Global",
    "portalUrl": "https://alliedglobaljobs.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "allshore",
    "company": "Allshore",
    "portalUrl": "https://jobs.workable.com/company/m7SBby6f77UusH9zVHSqGJ/jobs-at-allshore",
    "portalMode": "connector"
  },
  {
    "key": "alpaca",
    "company": "Alpaca",
    "portalUrl": "https://job-boards.greenhouse.io/alpaca?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "alphalion",
    "company": "Alphalion",
    "portalUrl": "https://job-boards.greenhouse.io/alphalion?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "alqueria",
    "company": "Alquería",
    "portalUrl": "https://xga.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "alseacolombiastarbucksdominosburgerkingpfchangsarchies",
    "company": "Alsea Colombia (Starbucks / Domino's / Burger King / P.F. Chang's / Archie's)",
    "portalUrl": "https://alsea.hiringroom.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "alstom",
    "company": "Alstom",
    "portalUrl": "https://jobsearch.alstom.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "altasvistas",
    "company": "Altas Vistas",
    "portalUrl": "https://altasvistasrh.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "altisales",
    "company": "AltiSales",
    "portalUrl": "https://job-boards.greenhouse.io/altisales?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "altoros",
    "company": "Altoros",
    "portalUrl": "https://jobs.workable.com/company/3Z8M4ms6QWsx9J1Pb4wkaB/jobs-at-altoros",
    "portalMode": "connector"
  },
  {
    "key": "alvys",
    "company": "Alvys",
    "portalUrl": "https://job-boards.greenhouse.io/alvys?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "amarilo",
    "company": "Amarilo",
    "portalUrl": "https://www.magneto365.com/co/empresas/amarilo/empleos",
    "portalMode": "connector"
  },
  {
    "key": "amazon",
    "company": "Amazon",
    "portalUrl": "https://www.amazon.jobs/en/locations/colombia",
    "portalMode": "link_only"
  },
  {
    "key": "amc",
    "company": "Amc",
    "portalUrl": "https://gestionhumanafamteam.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "americaneagle",
    "company": "American Eagle",
    "portalUrl": "https://www.magneto365.com/co/empresas/american-eagle/empleos",
    "portalMode": "connector"
  },
  {
    "key": "americanexpressglobalbusinesstravel",
    "company": "American Express Global Business Travel",
    "portalUrl": "https://travelhrportal.wd1.myworkdayjobs.com/Jobs?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "americanschoolway",
    "company": "American School Way",
    "portalUrl": "https://asw.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "americanino",
    "company": "Americanino Colombia",
    "portalUrl": "https://www.magneto365.com/co/empresas/americanino/empleos",
    "portalMode": "connector"
  },
  {
    "key": "amezquitacia",
    "company": "Amezquita & CIA",
    "portalUrl": "https://amezquita.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "amgen",
    "company": "Amgen",
    "portalUrl": "https://amgen.wd1.myworkdayjobs.com/Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "amplityhealth",
    "company": "Amplity Health",
    "portalUrl": "https://amplity.wd1.myworkdayjobs.com/amplityhealth?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "amwell",
    "company": "Amwell",
    "portalUrl": "https://job-boards.greenhouse.io/amwell?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "angelcityva",
    "company": "Angel City VA",
    "portalUrl": "https://angelcityva.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "animals",
    "company": "Animal's",
    "portalUrl": "https://animalsveterinaria.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ansira",
    "company": "Ansira",
    "portalUrl": "https://ansira.wd1.myworkdayjobs.com/ansira_careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "antenna",
    "company": "Antenna",
    "portalUrl": "https://job-boards.greenhouse.io/antenna?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "anthesisgroup",
    "company": "Anthesis Group",
    "portalUrl": "https://anthesisgroup.pinpointhq.com/",
    "portalMode": "connector"
  },
  {
    "key": "anthology",
    "company": "Anthology Inc",
    "portalUrl": "https://jobs.jobvite.com/anthology/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "antonpaar",
    "company": "Anton Paar",
    "portalUrl": "https://jobs.smartrecruiters.com/antonpaar1?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "anyoneai",
    "company": "Anyone AI",
    "portalUrl": "https://jobs.ashbyhq.com/anyone-ai",
    "portalMode": "connector"
  },
  {
    "key": "anyvan",
    "company": "AnyVan",
    "portalUrl": "https://jobs.ashbyhq.com/anyvan",
    "portalMode": "connector"
  },
  {
    "key": "apexit",
    "company": "ApexIT",
    "portalUrl": "https://job-boards.greenhouse.io/apexit?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "apiuxtech",
    "company": "Apiux Tech",
    "portalUrl": "https://apiuxtech.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "appgatecybersecurity",
    "company": "AppGate Cybersecurity, Inc.",
    "portalUrl": "https://jobs.workable.com/company/azBkdkXui3RVLSUCDJYAAh/jobs-at-appgate-cybersecurity%2C-inc.",
    "portalMode": "connector"
  },
  {
    "key": "applaudo",
    "company": "Applaudo",
    "portalUrl": "https://jobs.smartrecruiters.com/ApplaudoStudios?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "applusnorcontrol",
    "company": "Applus Norcontrol Colombia Limitada",
    "portalUrl": "https://applusnorcontrol.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "aptresources",
    "company": "Apt Resources",
    "portalUrl": "https://jobs.workable.com/company/kz8gXTSydz59F7iFgSfvxu/jobs-at-apt-resources",
    "portalMode": "connector"
  },
  {
    "key": "archerdanielsmidlandadm",
    "company": "Archer Daniels Midland (ADM)",
    "portalUrl": "https://sjobs.brassring.com/TGnewUI/Search/Home/Home?partnerid=25416&siteid=5702",
    "portalMode": "unsupported"
  },
  {
    "key": "archetypethemes",
    "company": "Archetype Themes",
    "portalUrl": "https://archetypestrategy.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "archy",
    "company": "Archy",
    "portalUrl": "https://jobs.ashbyhq.com/archy",
    "portalMode": "connector"
  },
  {
    "key": "aresscorredoresdeseguros",
    "company": "Aress Corredores De Seguros",
    "portalUrl": "https://aress.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "arionkoder",
    "company": "Arionkoder",
    "portalUrl": "https://job-boards.greenhouse.io/arionkoder?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "arismining",
    "company": "Aris Mining",
    "portalUrl": "https://www.magneto365.com/co/empresas/aris-mining/empleos",
    "portalMode": "connector"
  },
  {
    "key": "arq",
    "company": "ARQ",
    "portalUrl": "https://jobs.ashbyhq.com/ARQ",
    "portalMode": "connector"
  },
  {
    "key": "arquitecturadeltalento",
    "company": "Arquitectura del Talento",
    "portalUrl": "https://arquitecturadeltalento.hiringroom.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "arrise",
    "company": "ARRISE",
    "portalUrl": "https://jobs.jobvite.com/pragmaticplay/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "artmodesasbig",
    "company": "Art Mode S.A.S BIG",
    "portalUrl": "https://www.magneto365.com/co/empresas/maaji/empleos",
    "portalMode": "connector"
  },
  {
    "key": "artefact",
    "company": "Artefact",
    "portalUrl": "https://job-boards.greenhouse.io/artefactlinkedin?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "arthrex",
    "company": "Arthrex",
    "portalUrl": "https://careers.arthrex.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "arturocalle",
    "company": "Arturo Calle",
    "portalUrl": "https://www.magneto365.com/co/empresas/arturocalle/empleos",
    "portalMode": "connector"
  },
  {
    "key": "aseguradorasolidariadecolombia",
    "company": "Aseguradora Solidaria de Colombia",
    "portalUrl": "https://ibadqy.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "asocalungo",
    "company": "Asocalungo SAS",
    "portalUrl": "https://accionesyestrategias.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "aspentechnology",
    "company": "Aspen Technology",
    "portalUrl": "https://aspentech.wd5.myworkdayjobs.com/aspentech?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "aspenviewtechnologypartners",
    "company": "AspenView Technology Partners",
    "portalUrl": "https://job-boards.greenhouse.io/aspenviewtech?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "assist",
    "company": "Assist",
    "portalUrl": "https://assist.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "assistcard",
    "company": "Assist Card",
    "portalUrl": "https://assistcard.careers-page.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "assistworld",
    "company": "Assist World",
    "portalUrl": "https://jobs.lever.co/assist-world",
    "portalMode": "connector"
  },
  {
    "key": "assistantlaunch",
    "company": "Assistant Launch",
    "portalUrl": "https://jobs.workable.com/company/kRwgM5wxg2eBgFAk7JDoiq/jobs-at-assistant-launch",
    "portalMode": "connector"
  },
  {
    "key": "associatedenergygroupaegfuels",
    "company": "Associated Energy Group (AEG Fuels)",
    "portalUrl": "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=e2e0638e-98c0-469a-86b1-317c05719639&ccId=19000101_000001",
    "portalMode": "unsupported"
  },
  {
    "key": "assurant",
    "company": "Assurant",
    "portalUrl": "https://assurant.wd1.myworkdayjobs.com/Assurant_Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "astrazeneca",
    "company": "AstraZeneca",
    "portalUrl": "https://careers.astrazeneca.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "asylum",
    "company": "Asylum",
    "portalUrl": "https://asylum.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "atdev",
    "company": "ATDEV",
    "portalUrl": "https://atdev.freshteam.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "atlasassistants",
    "company": "Atlas Assistants",
    "portalUrl": "https://jobs.ashbyhq.com/atlas-assistants",
    "portalMode": "connector"
  },
  {
    "key": "atlascopco",
    "company": "Atlas Copco",
    "portalUrl": "https://www.jobs.atlascopcogroup.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "atlasgovernance",
    "company": "Atlas Governance",
    "portalUrl": "https://atlas-governance-es.gupy.io/",
    "portalMode": "link_only"
  },
  {
    "key": "atlashxm",
    "company": "Atlas HXM",
    "portalUrl": "https://job-boards.greenhouse.io/atlasxhm?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "atmosera",
    "company": "Atmosera",
    "portalUrl": "https://jobs.lever.co/atmosera",
    "portalMode": "connector"
  },
  {
    "key": "atomicinvest",
    "company": "Atomic Invest",
    "portalUrl": "https://jobs.ashbyhq.com/atomic-invest",
    "portalMode": "connector"
  },
  {
    "key": "augo",
    "company": "AUGO",
    "portalUrl": "https://jobs.workable.com/company/x4jQyqfz9mHFYwcpSZvM3s/jobs-at-augo",
    "portalMode": "connector"
  },
  {
    "key": "authenticbrandsgroup",
    "company": "Authentic Brands Group",
    "portalUrl": "https://job-boards.greenhouse.io/authenticbrandsgroup?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "autodesk",
    "company": "Autodesk",
    "portalUrl": "https://app.eightfold.ai/careers?location=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "autotecnicacolombiana",
    "company": "AUTOTECNICA COLOMBIANA S.A.S.",
    "portalUrl": "https://www.magneto365.com/co/empresas/auteco/empleos",
    "portalMode": "connector"
  },
  {
    "key": "auvik",
    "company": "Auvik",
    "portalUrl": "https://job-boards.greenhouse.io/auviknetworks?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "auxis",
    "company": "Auxis",
    "portalUrl": "https://jobs-auxis.icims.com/jobs/search?ss=1&searchKeyword=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "averydennison",
    "company": "Avery Dennison",
    "portalUrl": "https://jobs.smartrecruiters.com/AveryDennison?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "avianca",
    "company": "Avianca",
    "portalUrl": "https://jobs.avianca.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "avient",
    "company": "Avient",
    "portalUrl": "https://fa-eqzh-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/Avient/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "avreklaw",
    "company": "Avrek Law",
    "portalUrl": "https://avreklaw.pinpointhq.com/",
    "portalMode": "connector"
  },
  {
    "key": "axiskey",
    "company": "AxisKey",
    "portalUrl": "https://axiskey.hire.trakstar.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "axongroup",
    "company": "Axon Group Limitada.",
    "portalUrl": "https://axongroup.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "aztia",
    "company": "Aztia",
    "portalUrl": "https://aztia.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "azumo",
    "company": "Azumo",
    "portalUrl": "https://apply.workable.com/azumo/",
    "portalMode": "connector"
  },
  {
    "key": "bbraun",
    "company": "B. Braun",
    "portalUrl": "https://jobs.bbraun.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "backblaze",
    "company": "Backblaze",
    "portalUrl": "https://job-boards.greenhouse.io/backblaze?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "baincompany",
    "company": "Bain & Company",
    "portalUrl": "https://www.bain.com/careers/find-a-role/",
    "portalMode": "unsupported"
  },
  {
    "key": "bakerhughes",
    "company": "Baker Hughes",
    "portalUrl": "https://bakerhughes.wd5.myworkdayjobs.com/BakerHughes?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "bakermckenzie",
    "company": "Baker McKenzie",
    "portalUrl": "https://careers.bakermckenzie.com/en_US/opportunities/SearchJobs/Colombia",
    "portalMode": "connector"
  },
  {
    "key": "balanceados",
    "company": "BALANCEADOS S.A.",
    "portalUrl": "https://balanceados.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "bancoagrariodecolombia",
    "company": "Banco Agrario de Colombia",
    "portalUrl": "https://www.magneto365.com/co/empresas/banco-agrario/empleos",
    "portalMode": "connector"
  },
  {
    "key": "bancocajasocialfundaciongruposocial",
    "company": "Banco Caja Social (Fundación Grupo Social)",
    "portalUrl": "https://trabajaconnosotros.fundaciongruposocial.co/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "bancocontactar",
    "company": "Banco Contactar",
    "portalUrl": "https://www.magneto365.com/co/trabajos/empleo-en-banco-contactar",
    "portalMode": "unsupported"
  },
  {
    "key": "bancocovalto",
    "company": "Banco Covalto",
    "portalUrl": "https://covalto.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "bancodaviviendagrupobolivar",
    "company": "Banco Davivienda (Grupo Bolívar)",
    "portalUrl": "https://www.magneto365.com/co/empresas/davivienda/empleos",
    "portalMode": "connector"
  },
  {
    "key": "bancodelarepublica",
    "company": "Banco de la República",
    "portalUrl": "https://www.magneto365.com/co/empresas/banrep/empleos",
    "portalMode": "connector"
  },
  {
    "key": "bancodelasmicrofinanzasbancamia",
    "company": "BANCO DE LAS MICROFINANZAS - BANCAMIA",
    "portalUrl": "https://www.magneto365.com/co/empresas/bancamia/empleos",
    "portalMode": "connector"
  },
  {
    "key": "bancodeoccidente",
    "company": "Banco de Occidente",
    "portalUrl": "https://www.magneto365.com/co/empresas/banco-de-occidente/empleos",
    "portalMode": "connector"
  },
  {
    "key": "bancogeneral",
    "company": "Banco General",
    "portalUrl": "https://bancogeneral.hiringroom.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "bancounion",
    "company": "Banco Unión",
    "portalUrl": "https://www.magneto365.com/co/empresas/banco-union/empleos",
    "portalMode": "connector"
  },
  {
    "key": "bancolombia",
    "company": "Bancolombia",
    "portalUrl": "https://empleo.grupobancolombia.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "basf",
    "company": "BASF",
    "portalUrl": "https://basf.jobs/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "baskhealth",
    "company": "Bask Health",
    "portalUrl": "https://jobs.workable.com/company/tzJ2Win5SoWhhZerQWrMjH/jobs-at-bask-health",
    "portalMode": "connector"
  },
  {
    "key": "bathconceptsindependentdealers",
    "company": "Bath Concepts Independent Dealers",
    "portalUrl": "https://bciacrylic.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "bavariaabinbev",
    "company": "Bavaria (AB InBev)",
    "portalUrl": "https://wd1.myworkdaysite.com/recruiting/abinbev/COL",
    "portalMode": "unsupported"
  },
  {
    "key": "baxter",
    "company": "Baxter",
    "portalUrl": "https://baxter.wd1.myworkdayjobs.com/baxter?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "bayer",
    "company": "Bayer",
    "portalUrl": "https://bayer.eightfold.ai/careers",
    "portalMode": "connector"
  },
  {
    "key": "bbva",
    "company": "BBVA Colombia",
    "portalUrl": "https://bbva.wd3.myworkdayjobs.com/BBVA?locationCountry=e8106cd6a3534f2dba6fdee2d41db89d",
    "portalMode": "connector"
  },
  {
    "key": "bcdtravel",
    "company": "BCD Travel",
    "portalUrl": "https://jobs.bcdtravel.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "bdbectondickinsonandcompany",
    "company": "BD (Becton, Dickinson and Company)",
    "portalUrl": "https://bdx.wd1.myworkdayjobs.com/external_career_site_colombia?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "bechangeconsulting",
    "company": "Be.change Consulting",
    "portalUrl": "https://join.com/companies/bechangeconsulting",
    "portalMode": "unsupported"
  },
  {
    "key": "belltech",
    "company": "BELLTECH COLOMBIA S.A.",
    "portalUrl": "https://belltech.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "beontech",
    "company": "BEON.tech",
    "portalUrl": "https://jobs.workable.com/company/89CJ8DgUEyTfwAyioVxF6z/jobs-at-beon.tech",
    "portalMode": "connector"
  },
  {
    "key": "berlitz",
    "company": "Berlitz Colombia",
    "portalUrl": "https://recruiting.ultipro.com/BER1010BERLA/JobBoard/e29139b4-d372-4d70-a3ff-bd197b49e894",
    "portalMode": "unsupported"
  },
  {
    "key": "berryvirtualmedvirtualaivirtual",
    "company": "Berry Virtual | MedVirtual | AI Virtual",
    "portalUrl": "https://jobs.workable.com/company/aVq5xRJNo72ZMtBQXZDqvy/jobs-at-berry-virtual-%7C-medvirtual-%7C-ai-virtual",
    "portalMode": "connector"
  },
  {
    "key": "bet365",
    "company": "bet365",
    "portalUrl": "https://jobs.smartrecruiters.com/Bet3651?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "betssongroup",
    "company": "Betsson Group",
    "portalUrl": "https://job-boards.greenhouse.io/betsson?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "biaenergy",
    "company": "Bia Energy",
    "portalUrl": "https://jobs.lever.co/biaenergy",
    "portalMode": "connector"
  },
  {
    "key": "binance",
    "company": "Binance",
    "portalUrl": "https://job-boards.greenhouse.io/binance?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "bioforum",
    "company": "Bioforum",
    "portalUrl": "https://bioforum.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "biotronitech",
    "company": "BIOTRONITECH COLOMBIA S.A.S.",
    "portalUrl": "https://biotronitech.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "bitfinex",
    "company": "Bitfinex",
    "portalUrl": "https://bitfinex.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "blacksip",
    "company": "Blacksip",
    "portalUrl": "https://blacksip.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "blend360",
    "company": "Blend360",
    "portalUrl": "https://jobs.smartrecruiters.com/Blend360?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "blessingerlegal",
    "company": "Blessinger Legal",
    "portalUrl": "https://apply.workable.com/blessinger-legal/",
    "portalMode": "connector"
  },
  {
    "key": "blossom",
    "company": "Blossom",
    "portalUrl": "https://careers.jobscore.com/careers/blossom",
    "portalMode": "unsupported"
  },
  {
    "key": "blue",
    "company": "Blue",
    "portalUrl": "https://jobs.lever.co/blue",
    "portalMode": "connector"
  },
  {
    "key": "bluestout",
    "company": "Blue Stout",
    "portalUrl": "https://jobs.workable.com/company/rX57RcfggLdgB9f4ir9ssp/jobs-at-blue-stout",
    "portalMode": "connector"
  },
  {
    "key": "blueviewbuilder",
    "company": "Blue View Builder",
    "portalUrl": "https://jobs.workable.com/company/3Q3GHtKsLjcRVuYqGTbRDR/jobs-at-blue-view-builder",
    "portalMode": "connector"
  },
  {
    "key": "blueberrymarkets",
    "company": "Blueberry Markets",
    "portalUrl": "https://ats.rippling.com/bbtalent-pty-ltd/jobs",
    "portalMode": "connector"
  },
  {
    "key": "bluelightconsulting",
    "company": "Bluelight Consulting",
    "portalUrl": "https://jobs.lever.co/bluelightconsulting",
    "portalMode": "connector"
  },
  {
    "key": "bluetuskr",
    "company": "BlueTuskr",
    "portalUrl": "https://jobs.workable.com/company/wXuW9e7GpKvWUbiaegFVoK/jobs-at-bluetuskr",
    "portalMode": "connector"
  },
  {
    "key": "bmicompanies",
    "company": "BMI Companies",
    "portalUrl": "https://bmi.hiringroom.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "boehringeringelheim",
    "company": "BOEHRINGER INGELHEIM S.A.",
    "portalUrl": "https://jobs.boehringer-ingelheim.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "bold",
    "company": "Bold",
    "portalUrl": "https://bold.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "bolderapps",
    "company": "Bolder Apps",
    "portalUrl": "https://jobs.workable.com/company/nY5idbbQyYJ2eP14GCHtCh/jobs-at-bolder-apps",
    "portalMode": "connector"
  },
  {
    "key": "boothpartners",
    "company": "Booth & Partners",
    "portalUrl": "https://boothandpartners.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "bosch",
    "company": "Bosch",
    "portalUrl": "https://jobs.smartrecruiters.com/BoschGroup?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "bostonconsultinggroup",
    "company": "Boston Consulting Group",
    "portalUrl": "https://careers.bcg.com/global/en/search-results",
    "portalMode": "unsupported"
  },
  {
    "key": "bostonconsultinggroupbcg",
    "company": "Boston Consulting Group (BCG)",
    "portalUrl": "https://careers.bcg.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "bostonscientific",
    "company": "Boston Scientific",
    "portalUrl": "https://bostonscientific.eightfold.ai/careers?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "bptsoftware",
    "company": "Bpt Software",
    "portalUrl": "https://bpt.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "breakmark",
    "company": "Breakmark",
    "portalUrl": "https://jobs.ashbyhq.com/breakmark",
    "portalMode": "connector"
  },
  {
    "key": "briefcaselegalsupport",
    "company": "Briefcase Legal Support, LLC",
    "portalUrl": "https://jobs.workable.com/company/8ec2Rai67ZafRfALuiGQkn/jobs-at-briefcase-legal-support%2C-llc",
    "portalMode": "connector"
  },
  {
    "key": "bringit",
    "company": "BringIT",
    "portalUrl": "https://bringitps.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "brinks",
    "company": "Brink's",
    "portalUrl": "https://brinks.wd5.myworkdayjobs.com/BrinksGlobalCareers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "brinsa",
    "company": "BRINSA S.A",
    "portalUrl": "https://www.magneto365.com/co/empresas/brinsa/empleos",
    "portalMode": "connector"
  },
  {
    "key": "britishamericantobacco",
    "company": "British American Tobacco",
    "portalUrl": "https://careers.bat.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "broadvoice",
    "company": "Broadvoice",
    "portalUrl": "https://ats.rippling.com/broadvoice/jobs",
    "portalMode": "connector"
  },
  {
    "key": "btgpactual",
    "company": "BTG Pactual Colombia",
    "portalUrl": "https://job-boards.greenhouse.io/btgpactualla?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "buentipo",
    "company": "Buentipo Colombia",
    "portalUrl": "https://grupolobueno.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "buk",
    "company": "Buk",
    "portalUrl": "https://buk.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "bullpentalent",
    "company": "Bullpen Talent",
    "portalUrl": "https://jobs.ashbyhq.com/bullpen-talent",
    "portalMode": "connector"
  },
  {
    "key": "burson",
    "company": "Burson",
    "portalUrl": "https://job-boards.greenhouse.io/bursonglobalcareers?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "busuu",
    "company": "Busuu",
    "portalUrl": "https://busuu.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "buzzyboothcom",
    "company": "BuzzyBooth.com",
    "portalUrl": "https://jobs.workable.com/company/r5gUy18vBsmbzwtmDKRENq/jobs-at-buzzybooth.com",
    "portalMode": "connector"
  },
  {
    "key": "bybit",
    "company": "Bybit",
    "portalUrl": "https://job-boards.greenhouse.io/bybit?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "chrobinson",
    "company": "C.H. Robinson",
    "portalUrl": "https://chrobinson.wd5.myworkdayjobs.com/CHRobinson?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ciuniban",
    "company": "C.I. Unibán",
    "portalUrl": "https://www.magneto365.com/co/empresas/uniban/empleos",
    "portalMode": "connector"
  },
  {
    "key": "cabify",
    "company": "Cabify",
    "portalUrl": "https://job-boards.greenhouse.io/cabify?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "cabotcolombiacartagena",
    "company": "Cabot Colombia (Cartagena)",
    "portalUrl": "https://cabotcorp.wd12.myworkdayjobs.com/Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "cacabogados",
    "company": "Cac Abogados",
    "portalUrl": "https://cacabogados.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cacheventures",
    "company": "Cache Ventures",
    "portalUrl": "https://jobs.workable.com/company/qiFm7K2n1EFUcx8YuDV4Pd/jobs-at-cache-ventures",
    "portalMode": "connector"
  },
  {
    "key": "cadreai",
    "company": "Cadre AI",
    "portalUrl": "https://jobs.gem.com/go-cadre",
    "portalMode": "unsupported"
  },
  {
    "key": "caliza",
    "company": "Caliza",
    "portalUrl": "https://jobs.lever.co/caliza-financial-technologies",
    "portalMode": "connector"
  },
  {
    "key": "camaradecomerciodecali",
    "company": "Cámara de Comercio de Cali",
    "portalUrl": "https://www.magneto365.com/co/empresas/camara-comercio-cali/empleos",
    "portalMode": "connector"
  },
  {
    "key": "camaradecomerciodecartagena",
    "company": "Cámara de Comercio de Cartagena",
    "portalUrl": "https://jobs.airavirtual.com/cccartagena",
    "portalMode": "unsupported"
  },
  {
    "key": "camaradecomerciodemanizalesporcaldas",
    "company": "Cámara de Comercio de Manizales por Caldas",
    "portalUrl": "https://ccmpc.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "camaradecomerciodemedellinparaantioquia",
    "company": "Cámara de Comercio de Medellín para Antioquia",
    "portalUrl": "https://www.magneto365.com/co/empresas/camara-comercio-medellin/empleos",
    "portalMode": "connector"
  },
  {
    "key": "camaradecomerciodelorienteantioqueno",
    "company": "Cámara de Comercio del Oriente Antioqueño",
    "portalUrl": "https://maxtalentccoa.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "canals",
    "company": "Canals",
    "portalUrl": "https://jobs.ashbyhq.com/Canals",
    "portalMode": "connector"
  },
  {
    "key": "caninosyfelinoshospitalveterinario",
    "company": "Caninos Y Felinos Hospital Veterinario",
    "portalUrl": "https://caninosyfelinos.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cantabria",
    "company": "Cantabria",
    "portalUrl": "https://cantabria.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "capchase",
    "company": "Capchase",
    "portalUrl": "https://jobs.ashbyhq.com/capchase",
    "portalMode": "connector"
  },
  {
    "key": "capgemini",
    "company": "Capgemini",
    "portalUrl": "https://careers.capgemini.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "carazoenterprisesl",
    "company": "Carazo Enterprise SL",
    "portalUrl": "https://jobs.workable.com/company/vY7g6jhuPuc4LHodojegYW/jobs-at-carazo-enterprise-sl",
    "portalMode": "connector"
  },
  {
    "key": "carbonhealth",
    "company": "Carbon Health",
    "portalUrl": "https://ats.rippling.com/carbon-health/jobs",
    "portalMode": "connector"
  },
  {
    "key": "carbonbetter",
    "company": "CarbonBetter",
    "portalUrl": "https://carbonbetter.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "carlixplast",
    "company": "CARLIXPLAST S.A.S.",
    "portalUrl": "https://carlixplast.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "carnescasablanca",
    "company": "Carnes Casablanca",
    "portalUrl": "https://clusteritalfoods.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "carreramotos",
    "company": "CARRERA MOTOS S.A.S.",
    "portalUrl": "https://carreramotos.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "caseware",
    "company": "Caseware",
    "portalUrl": "https://jobs.lever.co/caseware",
    "portalMode": "connector"
  },
  {
    "key": "castillaagricola",
    "company": "Castilla Agricola S.A",
    "portalUrl": "https://agricolas.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "catalyte",
    "company": "Catalyte",
    "portalUrl": "https://catalyte.wd503.myworkdayjobs.com/catalyte?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "catonetworks",
    "company": "Cato Networks",
    "portalUrl": "https://job-boards.greenhouse.io/catonetworks?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "cbe",
    "company": "Cbe",
    "portalUrl": "https://cbe.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ceiba",
    "company": "Ceiba",
    "portalUrl": "https://ceiba.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ceinfes",
    "company": "Ceinfes",
    "portalUrl": "https://ceinfes.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "celerityfiber",
    "company": "Celerity Fiber LLC",
    "portalUrl": "https://celerityfiber.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "cemex",
    "company": "Cemex",
    "portalUrl": "https://jobs.cemex.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "cencoraamerisourcebergen",
    "company": "Cencora (AmerisourceBergen)",
    "portalUrl": "https://careers.cencora.com/us/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "cencosud",
    "company": "Cencosud Colombia",
    "portalUrl": "https://cencosud.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "cenit",
    "company": "Cenit",
    "portalUrl": "https://jobs.airavirtual.com/cenit",
    "portalMode": "unsupported"
  },
  {
    "key": "centralcervecera",
    "company": "Central Cervecera",
    "portalUrl": "https://www.magneto365.com/co/empresas/central-cervecera/empleos",
    "portalMode": "connector"
  },
  {
    "key": "centreforeffectivealtruism",
    "company": "Centre for Effective Altruism",
    "portalUrl": "https://jobs.ashbyhq.com/centreforeffectivealtruism",
    "portalMode": "connector"
  },
  {
    "key": "centrocomercialunicooutlet",
    "company": "Centro Comercial Unico Outlet",
    "portalUrl": "https://unicoconecta.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cervalle",
    "company": "Cervalle S.A",
    "portalUrl": "https://cervalle.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cesa",
    "company": "Cesa",
    "portalUrl": "https://personasyculturacesa.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cfacooperativafinanciera",
    "company": "CFA Cooperativa Financiera",
    "portalUrl": "https://www.cfa.com.co/trabaja-con-nosotros/",
    "portalMode": "connector"
  },
  {
    "key": "chaingpt",
    "company": "ChainGPT",
    "portalUrl": "https://apply.workable.com/chaingpt/",
    "portalMode": "connector"
  },
  {
    "key": "cheaf",
    "company": "Cheaf",
    "portalUrl": "https://cheaf.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "checkpointsoftware",
    "company": "Check Point Software",
    "portalUrl": "https://jobs.smartrecruiters.com/CheckPointSoftwareTechnologies2?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "chevignon",
    "company": "Chevignon Colombia",
    "portalUrl": "https://www.magneto365.com/co/empresas/chevignon/empleos",
    "portalMode": "connector"
  },
  {
    "key": "chiri",
    "company": "Chiri",
    "portalUrl": "https://jobs.gem.com/chiri",
    "portalMode": "unsupported"
  },
  {
    "key": "christie",
    "company": "Christie",
    "portalUrl": "https://jobs.workable.com/company/qGAJWSuR4iLDAR4QmPrXhz/jobs-at-christie",
    "portalMode": "connector"
  },
  {
    "key": "chubb",
    "company": "Chubb Colombia",
    "portalUrl": "https://fa-ewgu-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_2001/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "ciandt",
    "company": "Ciandt",
    "portalUrl": "https://jobs.lever.co/ciandt",
    "portalMode": "connector"
  },
  {
    "key": "cidenet",
    "company": "Cidenet",
    "portalUrl": "https://cidenet.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "cimaingenieria",
    "company": "Cima Ingenieria",
    "portalUrl": "https://cima.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cincoelementos",
    "company": "Cinco Elementos",
    "portalUrl": "https://cincoelementos.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cisco",
    "company": "Cisco",
    "portalUrl": "https://careers.cisco.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "citi",
    "company": "Citi",
    "portalUrl": "https://citi.eightfold.ai/careers?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "civitatis",
    "company": "Civitatis",
    "portalUrl": "https://civitatis.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "clara",
    "company": "Clara",
    "portalUrl": "https://job-boards.greenhouse.io/clara?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "clariant",
    "company": "Clariant",
    "portalUrl": "https://careers.clariant.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "claro",
    "company": "Claro Colombia",
    "portalUrl": "https://www.magneto365.com/co/empresas/claro-colombia/empleos",
    "portalMode": "connector"
  },
  {
    "key": "classys",
    "company": "Classys Colombia",
    "portalUrl": "https://medsystems.gupy.io/",
    "portalMode": "link_only"
  },
  {
    "key": "clearengine",
    "company": "Clear Engine",
    "portalUrl": "https://apply.workable.com/clear-engine/",
    "portalMode": "connector"
  },
  {
    "key": "clickhouse",
    "company": "Clickhouse",
    "portalUrl": "https://jobs.ashbyhq.com/clickhouse",
    "portalMode": "connector"
  },
  {
    "key": "clientaccelerators",
    "company": "Client Accelerators",
    "portalUrl": "https://jobs.workable.com/company/rtGujfLzwgfQ7a5BErzQwA/jobs-at-client-accelerators",
    "portalMode": "connector"
  },
  {
    "key": "clientsblackbox",
    "company": "Clients Blackbox, Inc.",
    "portalUrl": "https://jobs.workable.com/company/3p3F1NdjFtm3nPrkaXTft8/jobs-at-clients-blackbox%2C-inc.",
    "portalMode": "connector"
  },
  {
    "key": "clinchoice",
    "company": "ClinChoice",
    "portalUrl": "https://job-boards.greenhouse.io/clinchoice?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "clinicaloutcomessolutions",
    "company": "Clinical Outcomes Solutions",
    "portalUrl": "https://iblyjb.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "clipboard",
    "company": "Clipboard",
    "portalUrl": "https://jobs.ashbyhq.com/clipboard",
    "portalMode": "connector"
  },
  {
    "key": "clipbook",
    "company": "Clipbook",
    "portalUrl": "https://jobs.ashbyhq.com/clipbook",
    "portalMode": "connector"
  },
  {
    "key": "closterpharma",
    "company": "Closter Pharma",
    "portalUrl": "https://sanandopp.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cloudbeds",
    "company": "Cloudbeds",
    "portalUrl": "https://job-boards.greenhouse.io/cloudbedsthirdpartyboard?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "clouxter",
    "company": "CLOUXTER S.A.S.",
    "portalUrl": "https://clouxter.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cobaltotalent",
    "company": "Cobalto Talent",
    "portalUrl": "https://www.comeet.com/jobs/cobaltotalent/9A.00E",
    "portalMode": "unsupported"
  },
  {
    "key": "cobre",
    "company": "Cobre",
    "portalUrl": "https://job-boards.greenhouse.io/cobre?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "cocacolafemsa",
    "company": "Coca-Cola FEMSA",
    "portalUrl": "https://coca-colafemsa.com/trabaja-con-nosotros/",
    "portalMode": "unsupported"
  },
  {
    "key": "coderio",
    "company": "Coderio",
    "portalUrl": "https://jobs.lever.co/coderio",
    "portalMode": "connector"
  },
  {
    "key": "codex",
    "company": "Codex",
    "portalUrl": "https://jobs.ashbyhq.com/codex",
    "portalMode": "connector"
  },
  {
    "key": "coefficientgiving",
    "company": "Coefficient Giving",
    "portalUrl": "https://jobs.ashbyhq.com/coefficientgiving",
    "portalMode": "connector"
  },
  {
    "key": "coexito",
    "company": "Coéxito S.A.S",
    "portalUrl": "https://www.magneto365.com/co/empresas/coexito/empleos",
    "portalMode": "connector"
  },
  {
    "key": "coface",
    "company": "Coface",
    "portalUrl": "https://jobs.smartrecruiters.com/Coface?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "cogstate",
    "company": "Cogstate",
    "portalUrl": "https://cogstate.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "coinpoker",
    "company": "CoinPoker",
    "portalUrl": "https://coinpoker.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "cointelco",
    "company": "Cointelco",
    "portalUrl": "https://cointelco.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "colegionuevagranada",
    "company": "Colegio Nueva Granada",
    "portalUrl": "https://colegionuevagranada.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "colgatepalmolive",
    "company": "Colgate-Palmolive",
    "portalUrl": "https://jobs.colgate.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "collectiveresidential",
    "company": "Collective Residential",
    "portalUrl": "https://jobs.workable.com/company/mtMNHaRbeR9tHWxvLonEZk/jobs-at-collective-residential",
    "portalMode": "connector"
  },
  {
    "key": "colombiasinminas",
    "company": "Colombia Sin Minas",
    "portalUrl": "https://contraminas.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "colombianadecomercioalkostoyocorbeta",
    "company": "Colombiana de Comercio Alkosto y/o Corbeta",
    "portalUrl": "https://www.magneto365.com/co/empresas/corbeta/empleos",
    "portalMode": "connector"
  },
  {
    "key": "colombianadetrasplantes",
    "company": "Colombiana de Trasplantes",
    "portalUrl": "https://colombianadetrasplantes.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "colombina",
    "company": "COLOMBINA S.A.",
    "portalUrl": "https://www.magneto365.com/co/empresas/colombina/empleos",
    "portalMode": "connector"
  },
  {
    "key": "colsubsidio",
    "company": "Colsubsidio",
    "portalUrl": "https://trabajaconnosotros.colsubsidio.com/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "colurehealth",
    "company": "Colure Health",
    "portalUrl": "https://ats.rippling.com/colure-health/jobs",
    "portalMode": "connector"
  },
  {
    "key": "combine",
    "company": "Combine",
    "portalUrl": "https://combineglobalrecruitment.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "comercializadorasostenible",
    "company": "Comercializadora Sostenible SAS",
    "portalUrl": "https://cosostenible.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "comfama",
    "company": "Comfama",
    "portalUrl": "https://www.magneto365.com/co/empresas/comfama/empleos",
    "portalMode": "connector"
  },
  {
    "key": "communitysportspartners",
    "company": "Community Sports Partners",
    "portalUrl": "https://apply.workable.com/community-sports-partners/",
    "portalMode": "connector"
  },
  {
    "key": "companiainversionistacolombiana",
    "company": "Compañia Inversionista Colombiana SAS",
    "portalUrl": "https://globalsegurosdevida.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "compensar",
    "company": "Compensar",
    "portalUrl": "https://www.magneto365.com/co/empresas/compensar/empleos",
    "portalMode": "connector"
  },
  {
    "key": "concentrix",
    "company": "Concentrix",
    "portalUrl": "https://cnx.wd1.myworkdayjobs.com/external_global?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "connectassistance",
    "company": "Connect Assistance",
    "portalUrl": "https://connectassistance.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "connextglobal",
    "company": "Connextglobal",
    "portalUrl": "https://job-boards.greenhouse.io/connextglobal?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "consolcargo",
    "company": "CONSOLCARGO S.A.S.",
    "portalUrl": "https://consolcargo.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "construccioneszabdi",
    "company": "Construcciones Zabdi SAS",
    "portalUrl": "https://zabdi.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "constructor",
    "company": "Constructor",
    "portalUrl": "https://jobs.ashbyhq.com/constructor",
    "portalMode": "connector"
  },
  {
    "key": "constructorabolivar",
    "company": "Constructora Bolivar",
    "portalUrl": "https://www.magneto365.com/co/empresas/constructora-bolivar/empleos",
    "portalMode": "connector"
  },
  {
    "key": "constructoracolpatria",
    "company": "CONSTRUCTORA COLPATRIA S.A.S",
    "portalUrl": "https://www.magneto365.com/co/empresas/constructora-colpatria/empleos",
    "portalMode": "connector"
  },
  {
    "key": "constructoraconconcreto",
    "company": "Constructora Conconcreto",
    "portalUrl": "https://www.magneto365.com/co/empresas/conconcreto/empleos",
    "portalMode": "connector"
  },
  {
    "key": "constructorajaramillomora",
    "company": "Constructora Jaramillo Mora",
    "portalUrl": "https://jobs.airavirtual.com/jaramillomora",
    "portalMode": "unsupported"
  },
  {
    "key": "consultecci",
    "company": "Consultec Ci",
    "portalUrl": "https://talento-consultec.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "continental",
    "company": "Continental",
    "portalUrl": "https://jobs.smartrecruiters.com/Continental?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "controlrisks",
    "company": "Control Risks",
    "portalUrl": "https://jobs.workable.com/company/1eXXHxeg9VjpNhhwFSwcCW/jobs-at-control-risks",
    "portalMode": "connector"
  },
  {
    "key": "convatec",
    "company": "Convatec",
    "portalUrl": "https://careers.convatec.com/global/gb/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "convergeinsurance",
    "company": "Converge Insurance",
    "portalUrl": "https://converge-cybersecurity-insurance.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "cookunity",
    "company": "CookUnity",
    "portalUrl": "https://job-boards.greenhouse.io/cookunity?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "coomeva",
    "company": "Coomeva",
    "portalUrl": "https://trabajaconnosotros.coomeva.com.co/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "coondormobility",
    "company": "Coondor Mobility",
    "portalUrl": "https://coondor.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "coopercompanies",
    "company": "CooperCompanies",
    "portalUrl": "https://hcjy.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "cooperidgeconsultingfirm",
    "company": "Cooperidge Consulting Firm",
    "portalUrl": "https://jobs.workable.com/company/48FHwCfzMs3AWpzdh4hpdi/jobs-at-cooperidge-consulting-firm",
    "portalMode": "connector"
  },
  {
    "key": "coprocenva",
    "company": "COPROCENVA",
    "portalUrl": "https://www.magneto365.com/co/empresas/coprocenva/empleos",
    "portalMode": "connector"
  },
  {
    "key": "copservirltdalarebaja",
    "company": "Copservir Ltda. (La Rebaja)",
    "portalUrl": "https://idtalento.net/ofertas-de-trabajo-en/copservir",
    "portalMode": "unsupported"
  },
  {
    "key": "corbetatextiles",
    "company": "Corbeta Textiles",
    "portalUrl": "https://www.magneto365.com/co/empresas/corbeta-textiles/empleos",
    "portalMode": "connector"
  },
  {
    "key": "corelaboratories",
    "company": "Core Laboratories",
    "portalUrl": "https://corelab.wd12.myworkdayjobs.com/CLB?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "corporacionclubcampestre",
    "company": "Corporación Club Campestre",
    "portalUrl": "https://www.magneto365.com/co/empresas/club-campestre/empleos",
    "portalMode": "connector"
  },
  {
    "key": "corusinternational",
    "company": "Corus International",
    "portalUrl": "https://corus.applicantpro.com/jobs/",
    "portalMode": "unsupported"
  },
  {
    "key": "cosmitet",
    "company": "COSMITET",
    "portalUrl": "https://jobs.airavirtual.com/cosmitet",
    "portalMode": "unsupported"
  },
  {
    "key": "cotrafa",
    "company": "Cotrafa",
    "portalUrl": "https://cotrafa.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "counterpart",
    "company": "Counterpart",
    "portalUrl": "https://job-boards.greenhouse.io/counterpart?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "countryclubbarranquilla",
    "company": "Country Club Barranquilla",
    "portalUrl": "https://countrybarranquilla.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "coupasoftware",
    "company": "Coupa Software, Inc.",
    "portalUrl": "https://jobs.lever.co/coupa",
    "portalMode": "connector"
  },
  {
    "key": "coval",
    "company": "Coval Colombia SAS",
    "portalUrl": "https://klym.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "covergo",
    "company": "CoverGo",
    "portalUrl": "https://apply.workable.com/covergo/",
    "portalMode": "connector"
  },
  {
    "key": "cqfluency",
    "company": "CQ Fluency",
    "portalUrl": "https://ats.rippling.com/cq-fluency/jobs",
    "portalMode": "connector"
  },
  {
    "key": "craneworldwidelogistics",
    "company": "Crane Worldwide Logistics",
    "portalUrl": "https://recruiting2.ultipro.com/CRA1009CRWL/JobBoard/755fc3a5-077f-4395-ad9a-01ffdc6dea89",
    "portalMode": "unsupported"
  },
  {
    "key": "credicorpcapital",
    "company": "Credicorp Capital Colombia",
    "portalUrl": "https://www.carrerascredicorpcapital.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "crepesywaffles",
    "company": "Crepesywaffles",
    "portalUrl": "https://crepesywaffles.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cresteo",
    "company": "Cresteo",
    "portalUrl": "https://job-boards.greenhouse.io/cresteo?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "crewbloom",
    "company": "CrewBloom",
    "portalUrl": "https://crewbloom.pinpointhq.com/",
    "portalMode": "connector"
  },
  {
    "key": "crhtalentoenit",
    "company": "CRH Talento en IT",
    "portalUrl": "https://crhtalentoenit.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "cristaleriapeldar",
    "company": "CRISTALERIA PELDAR S.A.",
    "portalUrl": "https://jobs.smartrecruiters.com/O-I?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "crncygroup",
    "company": "CRNCY Group",
    "portalUrl": "https://jobs.workable.com/company/e4rrc59qM54GEHBJ7cok1L/jobs-at-crncy-group",
    "portalMode": "connector"
  },
  {
    "key": "crossboundary",
    "company": "CrossBoundary",
    "portalUrl": "https://crossboundary.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "crowdstrike",
    "company": "CrowdStrike",
    "portalUrl": "https://crowdstrike.wd5.myworkdayjobs.com/crowdstrikecareers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "crownholdings",
    "company": "Crown Holdings",
    "portalUrl": "https://crownholdings.wd501.myworkdayjobs.com/CrownHoldings?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "cruzverde",
    "company": "Cruz Verde Colombia",
    "portalUrl": "https://careers.femsasalud.com/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "crystalsasgefpuntoblancobabyfreshgalax",
    "company": "Crystal S.A.S. (GEF / Punto Blanco / Baby Fresh / Galax)",
    "portalUrl": "https://www.magneto365.com/co/empresas/crystal/empleos",
    "portalMode": "connector"
  },
  {
    "key": "crystaliaglass",
    "company": "Crystalia Glass",
    "portalUrl": "https://jobs.workable.com/company/bbhojoErrhT7DRdaCmY3Uj/jobs-at-crystalia-glass",
    "portalMode": "connector"
  },
  {
    "key": "cuatrecasas",
    "company": "Cuatrecasas",
    "portalUrl": "https://cuatrecasas.csod.com/ux/ats/careersite/4/home?c=cuatrecasas&country=co",
    "portalMode": "unsupported"
  },
  {
    "key": "cuentadealtocosto",
    "company": "Cuenta de Alto Costo",
    "portalUrl": "https://cuentadealtocosto.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cuestapartners",
    "company": "Cuesta Partners",
    "portalUrl": "https://jobs.ashbyhq.com/cuesta-partners",
    "portalMode": "connector"
  },
  {
    "key": "cummins",
    "company": "Cummins",
    "portalUrl": "https://fa-espx-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1005/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "cupula",
    "company": "CUPULA S.A.",
    "portalUrl": "https://cupula.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "cusointernational",
    "company": "Cuso International",
    "portalUrl": "https://jobs.workable.com/company/97b9brwchY83onUJLjjMzA/jobs-at-cuso-international",
    "portalMode": "connector"
  },
  {
    "key": "customerio",
    "company": "Customer.io",
    "portalUrl": "https://job-boards.greenhouse.io/customerio?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "cxmdirect",
    "company": "CXM Direct LLC",
    "portalUrl": "https://jobs.workable.com/company/ob7hFMHkPz7SnFSj5oLtax/jobs-at-cxm-direct-llc",
    "portalMode": "connector"
  },
  {
    "key": "dacodes",
    "company": "DaCodes",
    "portalUrl": "https://jobs.workable.com/company/goijhnJpebb8u4VmaiHi3T/jobs-at-dacodes",
    "portalMode": "connector"
  },
  {
    "key": "dalalmehta",
    "company": "Dalal & Mehta LLC",
    "portalUrl": "https://dalal-mehta-law-llc.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "dalbergadvisors",
    "company": "Dalberg Advisors",
    "portalUrl": "https://www.comeet.com/jobs/dalbergadvisors/2A.001",
    "portalMode": "unsupported"
  },
  {
    "key": "danone",
    "company": "Danone",
    "portalUrl": "https://esapply-danone.icims.com/jobs/search?ss=1&searchKeyword=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "databento",
    "company": "Databento",
    "portalUrl": "https://job-boards.greenhouse.io/databento?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "datadoglatam",
    "company": "Datadog LATAM",
    "portalUrl": "https://job-boards.greenhouse.io/datadog?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "davincitech",
    "company": "Davincitech",
    "portalUrl": "https://davincitech.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "davita",
    "company": "DaVita",
    "portalUrl": "https://davita.wd1.myworkdayjobs.com/Colombia_International?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "davivienda",
    "company": "Davivienda",
    "portalUrl": "https://www.magneto365.com/co/empresas/davivienda/empleos",
    "portalMode": "unsupported"
  },
  {
    "key": "dbsync",
    "company": "DBSync Inc",
    "portalUrl": "https://jobs.workable.com/company/bfDChYbxR1ZZqGqvUE47ph/jobs-at-dbsync-inc",
    "portalMode": "connector"
  },
  {
    "key": "decathlon",
    "company": "Decathlon Colombia",
    "portalUrl": "https://trabajaconnosotrosdecathlonco.gupy.io/",
    "portalMode": "link_only"
  },
  {
    "key": "dechra",
    "company": "Dechra",
    "portalUrl": "https://dechra.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "deloitte",
    "company": "Deloitte",
    "portalUrl": "https://www.deloitte.com/latam/es/careers.html",
    "portalMode": "unsupported"
  },
  {
    "key": "derevo",
    "company": "Derevo",
    "portalUrl": "https://derevo.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "designhub",
    "company": "Design Hub SAS",
    "portalUrl": "https://aispaces.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "despegar",
    "company": "Despegar",
    "portalUrl": "https://jobs.lever.co/despegar",
    "portalMode": "connector"
  },
  {
    "key": "deuna",
    "company": "DEUNA",
    "portalUrl": "https://jobs.lever.co/deuna",
    "portalMode": "connector"
  },
  {
    "key": "devpro",
    "company": "Dev.Pro",
    "portalUrl": "https://apply.workable.com/devpro/",
    "portalMode": "connector"
  },
  {
    "key": "devotedstudios",
    "company": "Devoted Studios",
    "portalUrl": "https://jobs.workable.com/company/dSRKPm7p5EVi8arn4yqYRG/jobs-at-devoted-studios",
    "portalMode": "connector"
  },
  {
    "key": "devsavant",
    "company": "DevSavant",
    "portalUrl": "https://jobs.ashbyhq.com/devsavant",
    "portalMode": "connector"
  },
  {
    "key": "dhl",
    "company": "DHL",
    "portalUrl": "https://careers.dhl.com/amer/es/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "diageo",
    "company": "Diageo",
    "portalUrl": "https://diageo.wd3.myworkdayjobs.com/Diageo_Careers",
    "portalMode": "connector"
  },
  {
    "key": "dialectica",
    "company": "Dialectica",
    "portalUrl": "https://job-boards.greenhouse.io/dqoh38hs82jhvfueho23cxnal?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "didiglobal",
    "company": "DiDi Global",
    "portalUrl": "https://careers-didiglobal.icims.com/jobs/search?ss=1&searchKeyword=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "dieboldnixdorf",
    "company": "Diebold Nixdorf",
    "portalUrl": "https://eeug.fa.us6.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "directvcolombiavriogrupowerthein",
    "company": "DIRECTV Colombia (Vrio / Grupo Werthein)",
    "portalUrl": "https://egky.fa.us6.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_2/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "dispropan",
    "company": "DISPROPAN S.A.S.",
    "portalUrl": "https://dispropan.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "distracom",
    "company": "DISTRACOM S.A.",
    "portalUrl": "https://www.magneto365.com/co/empresas/distracom/empleos",
    "portalMode": "connector"
  },
  {
    "key": "distribucionesaxa",
    "company": "Distribuciones Axa S.A.S",
    "portalUrl": "https://grupoaxa.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "distribuidoramolina",
    "company": "Distribuidora Molina",
    "portalUrl": "https://distribuidoramolinasas.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "distrilay",
    "company": "Distrilay",
    "portalUrl": "https://distrilay.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "distro",
    "company": "Distro",
    "portalUrl": "https://jobs.lever.co/distro",
    "portalMode": "connector"
  },
  {
    "key": "ditechgroup",
    "company": "Ditech Group Colombia",
    "portalUrl": "https://ditechgroup.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "division50",
    "company": "division50",
    "portalUrl": "https://jobs.workable.com/company/gRudG3AGTciXHWmUBsNe3T/jobs-at-division50",
    "portalMode": "connector"
  },
  {
    "key": "dixio",
    "company": "DiXiO",
    "portalUrl": "https://www.comeet.com/jobs/dixio/0B.00E",
    "portalMode": "unsupported"
  },
  {
    "key": "doitinternational",
    "company": "DoiT International",
    "portalUrl": "https://job-boards.greenhouse.io/doitintl?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "dolead",
    "company": "Dolead",
    "portalUrl": "https://dolead.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "donorbox",
    "company": "Donorbox",
    "portalUrl": "https://job-boards.greenhouse.io/donorbox?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "doola",
    "company": "doola",
    "portalUrl": "https://jobs.lever.co/doola",
    "portalMode": "connector"
  },
  {
    "key": "drreddyslaboratories",
    "company": "Dr. Reddy's Laboratories",
    "portalUrl": "https://jobs.smartrecruiters.com/DrReddysLaboratoriesLimited?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "dropi",
    "company": "Dropi",
    "portalUrl": "https://dropi.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ds",
    "company": "Ds",
    "portalUrl": "https://grupodistri.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "dunnhumby",
    "company": "dunnhumby",
    "portalUrl": "https://job-boards.greenhouse.io/dunnhumby?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "dupont",
    "company": "DuPont",
    "portalUrl": "https://careers.dupont.com/us/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "duppla",
    "company": "Duppla",
    "portalUrl": "https://duppla.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "dxctechnology",
    "company": "DXC Technology Colombia",
    "portalUrl": "https://dxctechnology.wd1.myworkdayjobs.com/DXCJobs?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "eaton",
    "company": "Eaton",
    "portalUrl": "https://eaton.eightfold.ai/careers?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ecolab",
    "company": "Ecolab",
    "portalUrl": "https://jobs.ecolab.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ecopetrol",
    "company": "Ecopetrol",
    "portalUrl": "https://jobs.ecopetrol.com.co/search/?createNewAlert=false&q=&locationsearch=",
    "portalMode": "connector"
  },
  {
    "key": "ectricol",
    "company": "Ectricol",
    "portalUrl": "https://ectricol.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "edelman",
    "company": "Edelman",
    "portalUrl": "https://djeholdings.wd5.myworkdayjobs.com/edelman-careers-e200?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "edetek",
    "company": "EDETEK",
    "portalUrl": "https://jobs.workable.com/company/mVtbsz1ovW59FCij7WoT2a/jobs-at-edetek",
    "portalMode": "connector"
  },
  {
    "key": "edgeuno",
    "company": "EdgeUno",
    "portalUrl": "https://edgeuno.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "edgewellpersonalcare",
    "company": "Edgewell Personal Care",
    "portalUrl": "https://careers.edgewell.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "efigasgasnatural",
    "company": "Efigas Gas Natural S.A. E.S.P",
    "portalUrl": "https://efigas.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "egis",
    "company": "Egis",
    "portalUrl": "https://jobs.smartrecruiters.com/egisgroup?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ejam",
    "company": "eJam",
    "portalUrl": "https://jobs.workable.com/company/xxwXveNB6i5TRdivoabJg2/jobs-at-ejam",
    "portalMode": "connector"
  },
  {
    "key": "ekumen",
    "company": "Ekumen",
    "portalUrl": "https://jobs.ashbyhq.com/ekumenlabs",
    "portalMode": "connector"
  },
  {
    "key": "elviajerohostels",
    "company": "El Viajero Hostels S.A.S.",
    "portalUrl": "https://viajerohostels.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "elanco",
    "company": "Elanco",
    "portalUrl": "https://elanco.wd5.myworkdayjobs.com/External_Career?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "electronicarts",
    "company": "Electronic Arts",
    "portalUrl": "https://jobs.ea.com/en_US/careers/SearchJobs/Bogota",
    "portalMode": "connector"
  },
  {
    "key": "elevateanddelegate",
    "company": "Elevate and Delegate",
    "portalUrl": "https://jobs.workable.com/company/oL8anaMc3L7hEkN8oLKogR/jobs-at-elevate-and-delegate",
    "portalMode": "connector"
  },
  {
    "key": "elevatebusiness",
    "company": "Elevate Business Colombia SAS",
    "portalUrl": "https://elevatecolombia.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "elevenlabs",
    "company": "Elevenlabs",
    "portalUrl": "https://jobs.ashbyhq.com/elevenlabs",
    "portalMode": "connector"
  },
  {
    "key": "elilillyandcompany",
    "company": "Eli Lilly and Company",
    "portalUrl": "https://lilly.wd115.myworkdayjobs.com/lly?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "elvtr",
    "company": "ELVTR",
    "portalUrl": "https://jobs.workable.com/company/aBGhzG1E9EjxZkfW8hmkuD/jobs-at-elvtr",
    "portalMode": "connector"
  },
  {
    "key": "emerson",
    "company": "Emerson",
    "portalUrl": "https://hdjq.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "emilabs",
    "company": "Emi Labs",
    "portalUrl": "https://jobs.lever.co/emilabs",
    "portalMode": "connector"
  },
  {
    "key": "empirical",
    "company": "Empirical",
    "portalUrl": "https://jobs.ashbyhq.com/Empirical",
    "portalMode": "connector"
  },
  {
    "key": "encora",
    "company": "Encora",
    "portalUrl": "https://job-boards.greenhouse.io/encora10?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "endava",
    "company": "Endava",
    "portalUrl": "https://jobs.smartrecruiters.com/Endava?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "enel",
    "company": "Enel Colombia",
    "portalUrl": "https://jobs.enel.com/es_ES/careers/JobOpeningsColombia/SearchJobs/Colombia",
    "portalMode": "connector"
  },
  {
    "key": "enertisapplus",
    "company": "Enertis Applus+",
    "portalUrl": "https://applusgroup.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "engflow",
    "company": "EngFlow",
    "portalUrl": "https://jobs.ashbyhq.com/engflow",
    "portalMode": "connector"
  },
  {
    "key": "engine",
    "company": "Engine",
    "portalUrl": "https://job-boards.greenhouse.io/engine?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "enlaceoperativo",
    "company": "ENLACE OPERATIVO S.A.",
    "portalUrl": "https://enlaceoperativo.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "entrepreneurcooperative",
    "company": "Entrepreneur Cooperative",
    "portalUrl": "https://operatorequity.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "enumerate",
    "company": "Enumerate",
    "portalUrl": "https://job-boards.greenhouse.io/enumerate?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "enveritas",
    "company": "Enveritas",
    "portalUrl": "https://job-boards.greenhouse.io/enveritas?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "epamsystems",
    "company": "EPAM Systems",
    "portalUrl": "https://careers.epam.com/en/jobs/colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "epmempresaspublicasdemedellin",
    "company": "EPM (Empresas Públicas de Medellín)",
    "portalUrl": "https://hbcp.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "equisoft",
    "company": "Equisoft",
    "portalUrl": "https://equisoft.wd10.myworkdayjobs.com/external?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ercoenergia",
    "company": "Erco Energia S.A.S.",
    "portalUrl": "https://erco.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ergomed",
    "company": "ERGOMED",
    "portalUrl": "https://jobs.smartrecruiters.com/ergomed?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ericsson",
    "company": "Ericsson",
    "portalUrl": "https://jobs.ericsson.com/careers?start=0&location=Colombia&pid=563121776666570&sort_by=distance&filter_include_remote=1&filter_include_relocation=0",
    "portalMode": "connector"
  },
  {
    "key": "esab",
    "company": "ESAB",
    "portalUrl": "https://esab.gupy.io/",
    "portalMode": "link_only"
  },
  {
    "key": "esinergia",
    "company": "Esinergia",
    "portalUrl": "https://esinergia.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "esprit",
    "company": "Esprit",
    "portalUrl": "https://www.magneto365.com/co/empresas/esprit/empleos",
    "portalMode": "connector"
  },
  {
    "key": "eticos",
    "company": "ETICOS  S.A.S.",
    "portalUrl": "https://www.magneto365.com/co/empresas/eticos/empleos",
    "portalMode": "connector"
  },
  {
    "key": "eurofins",
    "company": "Eurofins",
    "portalUrl": "https://jobs.smartrecruiters.com/Eurofins?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "euronet",
    "company": "Euronet",
    "portalUrl": "https://apply.workable.com/euronet/",
    "portalMode": "connector"
  },
  {
    "key": "everise",
    "company": "Everise",
    "portalUrl": "https://weareeverise.wd1.myworkdayjobs.com/referralcareer?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "everydaydose",
    "company": "Everyday Dose Inc.",
    "portalUrl": "https://jobs.workable.com/company/4bJtkxHyebJziPKkoRjxxS/jobs-at-everyday-dose-inc.",
    "portalMode": "connector"
  },
  {
    "key": "evolticompany",
    "company": "Evolti Company Sas Bic",
    "portalUrl": "https://evolti.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "evolution",
    "company": "Evolution",
    "portalUrl": "https://jobs.smartrecruiters.com/Evolution?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "exadel",
    "company": "Exadel",
    "portalUrl": "https://job-boards.greenhouse.io/exadelinc?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "exlexlservice",
    "company": "EXL (ExlService)",
    "portalUrl": "https://fa-ewjt-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_2/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "expatrioglobalservicesgmbh",
    "company": "Expatrio Global Services GmbH",
    "portalUrl": "https://expatrio1.jobs.personio.de/",
    "portalMode": "unsupported"
  },
  {
    "key": "experian",
    "company": "Experian",
    "portalUrl": "https://jobs.smartrecruiters.com/Experian?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "expresoviajesyturismo",
    "company": "Expreso Viajes y Turismo",
    "portalUrl": "https://jobs.airavirtual.com/expresoviajes",
    "portalMode": "unsupported"
  },
  {
    "key": "expresschipping",
    "company": "Express Chipping",
    "portalUrl": "https://jobs.lever.co/chipping-concrete",
    "portalMode": "connector"
  },
  {
    "key": "ey",
    "company": "EY",
    "portalUrl": "https://careers.ey.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "eycingenieros",
    "company": "EYC Ingenieros",
    "portalUrl": "https://eycingenieros.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "fabricanacionaldeautopartesfanalca",
    "company": "FABRICA NACIONAL DE AUTOPARTES FANALCA S.A.",
    "portalUrl": "https://empleoscolombia.fnservicios.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "factored",
    "company": "Factored",
    "portalUrl": "https://job-boards.greenhouse.io/factored?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "falck",
    "company": "Falck",
    "portalUrl": "https://fa-expf-saasfaeuraprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "familyoffice",
    "company": "Family Office",
    "portalUrl": "https://jobs.workable.com/company/7p7JyYbdC4QjTKqAU4bKTH/jobs-at-family-office",
    "portalMode": "connector"
  },
  {
    "key": "farmatodo",
    "company": "Farmatodo C.A",
    "portalUrl": "https://www.magneto365.com/co/empresas/farmatodo/empleos",
    "portalMode": "connector"
  },
  {
    "key": "fastly",
    "company": "Fastly",
    "portalUrl": "https://job-boards.greenhouse.io/fastlymexico?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "fbm",
    "company": "Fbm",
    "portalUrl": "https://fbm.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "felixpago",
    "company": "Félix Pago",
    "portalUrl": "https://jobs.gem.com/felix",
    "portalMode": "unsupported"
  },
  {
    "key": "femsa",
    "company": "Femsa",
    "portalUrl": "https://careers.femsa.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "feverup",
    "company": "Feverup",
    "portalUrl": "https://job-boards.greenhouse.io/feverup?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "filta",
    "company": "Filta.",
    "portalUrl": "https://jobs.jobvite.com/filtaglobal-careers/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "finaktiva",
    "company": "Finaktiva",
    "portalUrl": "https://jobs.smartrecruiters.com/FinaktivaSAS?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "finch",
    "company": "Finch",
    "portalUrl": "https://jobs.ashbyhq.com/finch",
    "portalMode": "connector"
  },
  {
    "key": "fincomercio",
    "company": "Fincomercio",
    "portalUrl": "https://fincoatulado.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "fincoval",
    "company": "Fincoval",
    "portalUrl": "https://ecosistemafintech.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "findasense",
    "company": "Findasense",
    "portalUrl": "https://jobs.workable.com/company/isCd8fLqLov7jR7DwQUGgC/jobs-at-findasense",
    "portalMode": "connector"
  },
  {
    "key": "fintiba",
    "company": "Fintiba",
    "portalUrl": "https://fintiba.jobs.personio.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "firstinsolutions",
    "company": "First In Solutions",
    "portalUrl": "https://firstinsolutions.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "fiserv",
    "company": "Fiserv",
    "portalUrl": "https://careers.fiserv.com/us/en/search-results",
    "portalMode": "connector"
  },
  {
    "key": "fitchgroup",
    "company": "Fitch Group",
    "portalUrl": "https://careers.fitch.group/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "five9",
    "company": "Five9",
    "portalUrl": "https://job-boards.greenhouse.io/five9?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "flamingo",
    "company": "Flamingo",
    "portalUrl": "https://job-boards.greenhouse.io/flamingo?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "flex",
    "company": "Flex",
    "portalUrl": "https://job-boards.greenhouse.io/flex?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "flipp",
    "company": "Flipp",
    "portalUrl": "https://job-boards.greenhouse.io/flipp?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "flutterflow",
    "company": "FlutterFlow",
    "portalUrl": "https://jobs.ashbyhq.com/flutterflow",
    "portalMode": "connector"
  },
  {
    "key": "focusinterpreting",
    "company": "Focus Interpreting",
    "portalUrl": "https://jobs.workable.com/company/raRX799hZrQoQ3kdwfe6ao/jobs-at-focus-interpreting",
    "portalMode": "connector"
  },
  {
    "key": "fondex",
    "company": "Fondex",
    "portalUrl": "https://fondexgh.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "forteglobal",
    "company": "Forte Global",
    "portalUrl": "https://ats.rippling.com/forte-global/jobs",
    "portalMode": "connector"
  },
  {
    "key": "fortinet",
    "company": "Fortinet",
    "portalUrl": "https://edel.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_2001/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "fortive",
    "company": "Fortive",
    "portalUrl": "https://ejta.fa.us6.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "fortra",
    "company": "Fortra",
    "portalUrl": "https://fortra.wd12.myworkdayjobs.com/fortracareers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "fortrea",
    "company": "Fortrea",
    "portalUrl": "https://careers.fortrea.com/us/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "foundation",
    "company": "Foundation",
    "portalUrl": "https://jobs.workable.com/company/o8S8wPp7ktMdBugyHvQofo/jobs-at-foundation",
    "portalMode": "connector"
  },
  {
    "key": "foundationai",
    "company": "Foundation AI",
    "portalUrl": "https://foundationai.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "foundever",
    "company": "Foundever",
    "portalUrl": "https://jobs.foundever.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "fountain",
    "company": "Fountain",
    "portalUrl": "https://ats.rippling.com/fountain/jobs",
    "portalMode": "connector"
  },
  {
    "key": "fourseasons",
    "company": "Four Seasons",
    "portalUrl": "https://careers.fourseasons.com/us/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "fpmarkets",
    "company": "FP Markets",
    "portalUrl": "https://jobs.workable.com/company/tVZf6MdFwScrmY5VrWaPfB/jobs-at-fp-markets",
    "portalMode": "connector"
  },
  {
    "key": "fpmglobal",
    "company": "FPM Global",
    "portalUrl": "https://jobs.workable.com/company/gwQM3V154A6tYW262tXSpf/jobs-at-fpm-global",
    "portalMode": "connector"
  },
  {
    "key": "fracttal",
    "company": "Fracttal",
    "portalUrl": "https://app.genoma.work/jobs/fracttal",
    "portalMode": "unsupported"
  },
  {
    "key": "franklinelectric",
    "company": "Franklin Electric",
    "portalUrl": "https://franklin-electric.pinpointhq.com/",
    "portalMode": "connector"
  },
  {
    "key": "freedup",
    "company": "FreedUp",
    "portalUrl": "https://apply.workable.com/freedup/",
    "portalMode": "connector"
  },
  {
    "key": "freelancelatinamerica",
    "company": "Freelance Latin America",
    "portalUrl": "https://apply.workable.com/freelance-latin-america/",
    "portalMode": "connector"
  },
  {
    "key": "freewayconsulting",
    "company": "Freeway Consulting",
    "portalUrl": "https://freewayconsulting.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "fuku",
    "company": "Fuku",
    "portalUrl": "https://jobs.workable.com/company/cVzy4Zi49yLx9EZznjyX2v/jobs-at-fuku",
    "portalMode": "connector"
  },
  {
    "key": "fullstory",
    "company": "Fullstory",
    "portalUrl": "https://jobs.ashbyhq.com/fullstory",
    "portalMode": "connector"
  },
  {
    "key": "fygaro",
    "company": "Fygaro",
    "portalUrl": "https://jobs.smartrecruiters.com/Fygaro?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "gpglobalizationpartners",
    "company": "G-P (Globalization Partners)",
    "portalUrl": "https://job-boards.greenhouse.io/globalizationpartners?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "gabrica",
    "company": "GABRICA S.A.S.",
    "portalUrl": "https://gabrica.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "gallagher",
    "company": "Gallagher",
    "portalUrl": "https://latamjobs-ajg.icims.com/jobs/search?ss=1&searchKeyword=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "gamebreakingstudios",
    "company": "Gamebreaking Studios",
    "portalUrl": "https://gamebreaking-studios-inc.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "gaminginnovationgroupgig",
    "company": "Gaming Innovation Group (GiG)",
    "portalUrl": "https://gig.pinpointhq.com/",
    "portalMode": "connector"
  },
  {
    "key": "gaseosasposadatobon",
    "company": "GASEOSAS POSADA TOBON S.A.",
    "portalUrl": "https://www.magneto365.com/co/empresas/postobon/empleos",
    "portalMode": "connector"
  },
  {
    "key": "gbm",
    "company": "GBM",
    "portalUrl": "https://gbmcostaricacompanyid3101003252.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "gehealthcare",
    "company": "GE HealthCare",
    "portalUrl": "https://careers.gehealthcare.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "geeksonsite",
    "company": "Geeks on Site",
    "portalUrl": "https://apply.workable.com/geeks-on-site/",
    "portalMode": "connector"
  },
  {
    "key": "generation",
    "company": "Generation",
    "portalUrl": "https://generation.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "genesisorthopedicssportsmedicine",
    "company": "Genesis Orthopedics & Sports Medicine",
    "portalUrl": "https://jobs.workable.com/company/5mPAGzTzKZGY4fxAz3Acoz/jobs-at-genesis-orthopedics-%26-sports-medicine",
    "portalMode": "connector"
  },
  {
    "key": "genfar",
    "company": "Genfar",
    "portalUrl": "https://jobs.smartrecruiters.com/Genfar?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "geniusagency",
    "company": "Genius Agency",
    "portalUrl": "https://apply.workable.com/genusagencyai/",
    "portalMode": "connector"
  },
  {
    "key": "geniussports",
    "company": "Genius Sports",
    "portalUrl": "https://job-boards.greenhouse.io/geniussports?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "genpact",
    "company": "Genpact",
    "portalUrl": "https://genpact.wd108.myworkdayjobs.com/External_Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "gentecompetente",
    "company": "Gente Competente",
    "portalUrl": "https://gentecompetente.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "genuinelab",
    "company": "Genuine Lab",
    "portalUrl": "https://genuinelab.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "geovictoria",
    "company": "GeoVictoria",
    "portalUrl": "https://geovictoria.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "gerenciaselecta",
    "company": "Gerencia Selecta",
    "portalUrl": "https://gerenciaselecta.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "gesthionorganizacional",
    "company": "Gesthion Organizacional",
    "portalUrl": "https://gesthion.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "gfttechnologiescolombiasophossolutions",
    "company": "GFT Technologies Colombia (Sophos Solutions)",
    "portalUrl": "https://jobs.gft.com/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ghlhoteles",
    "company": "GHL Hoteles",
    "portalUrl": "https://ghlcreadoresdeexperiencias.hiringroom.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "giglatam",
    "company": "Gig Latam",
    "portalUrl": "https://giglatam.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "gileadsciences",
    "company": "Gilead Sciences",
    "portalUrl": "https://gilead.wd1.myworkdayjobs.com/gileadcareers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "gimnasiocolombobritanicogcb",
    "company": "Gimnasio Colombo Británico - Gcb",
    "portalUrl": "https://gcb.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "gimnasiofontana",
    "company": "GIMNASIO FONTANA S.A.",
    "portalUrl": "https://gimnasiofontana.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "givaudan",
    "company": "Givaudan",
    "portalUrl": "https://careers.givaudan.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "globalmvm",
    "company": "Global MVM",
    "portalUrl": "https://jobs.smartrecruiters.com/mvmingenieradesoftware?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "globalpacificsupport",
    "company": "Global Pacific Support",
    "portalUrl": "https://jobs.workable.com/company/vaVLELKAp1hecgRaS8vLGE/jobs-at-global-pacific-support",
    "portalMode": "connector"
  },
  {
    "key": "globalpartnerships",
    "company": "Global Partnerships",
    "portalUrl": "https://recruiting.paylocity.com/recruiting/jobs/All/5cdb6ce6-9a99-4c48-b1a5-becdc276ab05/Global-Partnerships",
    "portalMode": "unsupported"
  },
  {
    "key": "globaluniversitysystems",
    "company": "Global University Systems",
    "portalUrl": "https://gusglobaluniversitysystems-global-university-systems.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "global66",
    "company": "Global66",
    "portalUrl": "https://global66.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "globalli",
    "company": "Globalli",
    "portalUrl": "https://job-boards.greenhouse.io/globalli?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "globant",
    "company": "Globant",
    "portalUrl": "https://career.globant.com/?country=CO",
    "portalMode": "unsupported"
  },
  {
    "key": "gmfinancial",
    "company": "GM Financial",
    "portalUrl": "https://fa-exvu-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1003/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "godoycordoba",
    "company": "Godoy Cordoba",
    "portalUrl": "https://godoy.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "gofluent",
    "company": "goFLUENT",
    "portalUrl": "https://gofluentjobs-1737148459.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "goglobal",
    "company": "GoGlobal",
    "portalUrl": "https://jobs.workable.com/company/nYn7cS6gDJbM77wH8Y44Ro/jobs-at-goglobal",
    "portalMode": "connector"
  },
  {
    "key": "goldrh",
    "company": "GOLD RH S.A.S",
    "portalUrl": "https://www.magneto365.com/co/empresas/gold-rh/empleos",
    "portalMode": "connector"
  },
  {
    "key": "gomaterials",
    "company": "GoMaterials",
    "portalUrl": "https://jobs.lever.co/gomaterials",
    "portalMode": "connector"
  },
  {
    "key": "gomezleemarketing",
    "company": "GomezLee Marketing",
    "portalUrl": "https://glm.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "gomining",
    "company": "GoMining",
    "portalUrl": "https://jobs.workable.com/company/4QXTehD2sHXYvRQ8UPYJh3/jobs-at-gomining",
    "portalMode": "connector"
  },
  {
    "key": "goodrec",
    "company": "GoodRec",
    "portalUrl": "https://goodrec.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "goodsservices",
    "company": "Goods & Services",
    "portalUrl": "https://job-boards.greenhouse.io/goodsservices?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "goodstack",
    "company": "Goodstack",
    "portalUrl": "https://jobs.ashbyhq.com/goodstack",
    "portalMode": "connector"
  },
  {
    "key": "google",
    "company": "Google",
    "portalUrl": "https://www.google.com/about/careers/applications/jobs/results/?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "gorillalogic",
    "company": "Gorillalogic",
    "portalUrl": "https://gorillalogic.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "goyurt",
    "company": "Goyurt",
    "portalUrl": "https://goyurt.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "gpstrategiescorporation",
    "company": "GP Strategies Corporation",
    "portalUrl": "https://eetz.fa.us6.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "gr8tech",
    "company": "GR8 Tech",
    "portalUrl": "https://jobs.ashbyhq.com/gr8-tech",
    "portalMode": "connector"
  },
  {
    "key": "gramianconsultinggroup",
    "company": "Gramian Consulting Group",
    "portalUrl": "https://jobs.workable.com/company/kANY7hHLXDH7fUqyifRLmf/jobs-at-gramian-consulting-group",
    "portalMode": "connector"
  },
  {
    "key": "grantthornton",
    "company": "Grant Thornton Colombia",
    "portalUrl": "https://grantthornton.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "greenmovil",
    "company": "Green Móvil",
    "portalUrl": "https://greentalent.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "groupib",
    "company": "Group-IB",
    "portalUrl": "https://job-boards.greenhouse.io/groupib?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "grundfos",
    "company": "Grundfos",
    "portalUrl": "https://jobs.grundfos.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "grupoargos",
    "company": "Grupo Argos",
    "portalUrl": "https://jobs.grupoargos.com/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "grupoavaltalentoaval",
    "company": "Grupo Aval (Talento Aval)",
    "portalUrl": "https://www.talentoaval.com.co/buscar-vacantes",
    "portalMode": "unsupported"
  },
  {
    "key": "grupobimbo",
    "company": "Grupo Bimbo",
    "portalUrl": "https://grupobimbo.csod.com/ux/ats/careersite/1/home?c=grupobimbo&country=co",
    "portalMode": "unsupported"
  },
  {
    "key": "grupobios",
    "company": "Grupo BIOS",
    "portalUrl": "https://www.magneto365.com/co/empresas/grupo-bios/empleos",
    "portalMode": "connector"
  },
  {
    "key": "grupocolviva",
    "company": "Grupo Colviva",
    "portalUrl": "https://grupocolviva.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "grupoepmfilialesessachecedeqcx2",
    "company": "Grupo EPM Filiales (ESSA / CHEC / EDEQ) CX_2",
    "portalUrl": "https://hbcp.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_2/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "grupoexito",
    "company": "Grupo Éxito",
    "portalUrl": "https://www.magneto365.com/co/empresas/grupo-exito/empleos",
    "portalMode": "connector"
  },
  {
    "key": "grupomagnetron",
    "company": "GRUPO MAGNETRON S.A.S.",
    "portalUrl": "https://magnetron.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "grupomanuelita",
    "company": "Grupo Manuelita",
    "portalUrl": "https://manuelitaazucaryenergia.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "grupomok",
    "company": "Grupo Mok",
    "portalUrl": "https://grupomok.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "gruponutresa",
    "company": "Grupo Nutresa",
    "portalUrl": "https://www.magneto365.com/co/empresas/jobs-nutresa/empleos",
    "portalMode": "connector"
  },
  {
    "key": "grupopetromil",
    "company": "Grupo Petromil",
    "portalUrl": "https://petromil.hiringroom.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "grupoprevisalud",
    "company": "Grupo Previsalud",
    "portalUrl": "https://previsalud.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "grupopuertodecartagenasprccontecar",
    "company": "Grupo Puerto de Cartagena (SPRC / Contecar)",
    "portalUrl": "https://www.magneto365.com/co/empresas/talento-puerto-cartagena/empleos",
    "portalMode": "connector"
  },
  {
    "key": "grupotakami",
    "company": "Grupo Takami",
    "portalUrl": "https://takamicontigo.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "grupouma",
    "company": "GRUPO UMA S.A.S",
    "portalUrl": "https://grupouma.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "gsbsolutions",
    "company": "GSB Solutions",
    "portalUrl": "https://gsbsolutions1.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "gsdassociates",
    "company": "GSD Associates",
    "portalUrl": "https://gsdoutsource.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "gsk",
    "company": "GSK",
    "portalUrl": "https://jobs.gsk.com/gb/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "gtd",
    "company": "Gtd Colombia SAS",
    "portalUrl": "https://grupogtd.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "guesty",
    "company": "Guesty",
    "portalUrl": "https://www.comeet.com/jobs/guesty/10.000",
    "portalMode": "unsupported"
  },
  {
    "key": "gxa",
    "company": "GXA",
    "portalUrl": "https://jobs.workable.com/company/kY8umiBXdAeZYnt3xvv1yT/jobs-at-gxa",
    "portalMode": "connector"
  },
  {
    "key": "hacingenieria",
    "company": "Hac Ingenieria",
    "portalUrl": "https://hacingenieria.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "haceb",
    "company": "Haceb",
    "portalUrl": "https://www.magneto365.com/co/empresas/haceb/empleos",
    "portalMode": "connector"
  },
  {
    "key": "hadleydesigns",
    "company": "Hadley Designs",
    "portalUrl": "https://jobs.workable.com/company/gxdixZZqo5tDYEAeYWrNFb/jobs-at-hadley-designs",
    "portalMode": "connector"
  },
  {
    "key": "hadrian",
    "company": "Hadrian",
    "portalUrl": "https://careers.hadrian.io/jobs",
    "portalMode": "connector"
  },
  {
    "key": "haleon",
    "company": "Haleon",
    "portalUrl": "https://careers.haleon.com/careers/job/563705893230407-regulatory-affairs-coordinator-bogota-samsung-tower-bogota-colombia?domain=haleon.com",
    "portalMode": "unsupported"
  },
  {
    "key": "halliburton",
    "company": "Halliburton",
    "portalUrl": "https://jobs.halliburton.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "handicapinternational",
    "company": "Handicap International",
    "portalUrl": "https://jobs.workable.com/company/jfkfpFKQXUaLZaYaoEDTZ2/jobs-at-handicap-international",
    "portalMode": "connector"
  },
  {
    "key": "handoff",
    "company": "Handoff",
    "portalUrl": "https://jobs.ashbyhq.com/yourhandoff",
    "portalMode": "connector"
  },
  {
    "key": "happyrobot",
    "company": "HappyRobot",
    "portalUrl": "https://jobs.ashbyhq.com/happyrobot.ai",
    "portalMode": "connector"
  },
  {
    "key": "hatch",
    "company": "Hatch",
    "portalUrl": "https://jobs.hatch.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "haulerhero",
    "company": "Hauler Hero",
    "portalUrl": "https://jobs.ashbyhq.com/hauler-hero",
    "portalMode": "connector"
  },
  {
    "key": "havenly",
    "company": "Havenly",
    "portalUrl": "https://ats.rippling.com/havenlybrands/jobs",
    "portalMode": "connector"
  },
  {
    "key": "hbhumanbioscience",
    "company": "Hb Human Bioscience SAS",
    "portalUrl": "https://hbhuman.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "heinsohn",
    "company": "Heinsohn",
    "portalUrl": "https://heinsohn.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "heirloom",
    "company": "Heirloom",
    "portalUrl": "https://ats.rippling.com/heirloom_careers/jobs",
    "portalMode": "connector"
  },
  {
    "key": "heliosworldwide",
    "company": "Helios Worldwide",
    "portalUrl": "https://heliosww.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "hellokindred",
    "company": "HelloKindred",
    "portalUrl": "https://jobs.smartrecruiters.com/hellokindred?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "henkel",
    "company": "Henkel",
    "portalUrl": "https://henkel.csod.com/ux/ats/careersite/1/home?c=henkel&country=co",
    "portalMode": "unsupported"
  },
  {
    "key": "henkia",
    "company": "HENKIA",
    "portalUrl": "https://www.magneto365.com/co/empresas/henkia/empleos",
    "portalMode": "connector"
  },
  {
    "key": "hewlettpackardenterprise",
    "company": "Hewlett Packard Enterprise",
    "portalUrl": "https://careers.hpe.com/us/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "hilbert",
    "company": "Hilbert",
    "portalUrl": "https://ats.rippling.com/hilbert/jobs",
    "portalMode": "connector"
  },
  {
    "key": "hilton",
    "company": "Hilton",
    "portalUrl": "https://efet.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "himedsolutions",
    "company": "Himed Solutions S.A.S",
    "portalUrl": "https://himedsolutions.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "hiredigital",
    "company": "Hire Digital",
    "portalUrl": "https://jobs.workable.com/company/3xiRQ1z94WTW6LtSznd2pi/jobs-at-hire-digital",
    "portalMode": "connector"
  },
  {
    "key": "hirehangar",
    "company": "Hire Hangar",
    "portalUrl": "https://jobs.ashbyhq.com/hirehangar",
    "portalMode": "connector"
  },
  {
    "key": "hirehoratiocx",
    "company": "Hire Horatio CX",
    "portalUrl": "https://hirehoratiocx.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "hireoverseas",
    "company": "Hire Overseas",
    "portalUrl": "https://jobs.workable.com/company/cvRB9R7vtuSYbz8sUcfYEC/jobs-at-hire-overseas",
    "portalMode": "connector"
  },
  {
    "key": "hireresolvecom",
    "company": "Hire Resolve.com",
    "portalUrl": "https://jobs.workable.com/company/e4WJLfrQ6swT9ChxU7G5iT/jobs-at-hire-resolve.com",
    "portalMode": "connector"
  },
  {
    "key": "hireframe",
    "company": "Hireframe",
    "portalUrl": "https://jobs.workable.com/company/g6LMGb9Evyir8XkASpQBF9/jobs-at-hireframe",
    "portalMode": "connector"
  },
  {
    "key": "hirehawk",
    "company": "HireHawk",
    "portalUrl": "https://apply.workable.com/hirehawk/",
    "portalMode": "connector"
  },
  {
    "key": "hitachihitachienergy",
    "company": "Hitachi / Hitachi Energy",
    "portalUrl": "https://hitachi.wd1.myworkdayjobs.com/hitachi?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "hockeystack",
    "company": "HockeyStack",
    "portalUrl": "https://jobs.ashbyhq.com/hockeystack",
    "portalMode": "connector"
  },
  {
    "key": "holcimabs",
    "company": "Holcim ABS",
    "portalUrl": "https://careers.holcimgroup.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "hopae",
    "company": "Hopae",
    "portalUrl": "https://jobs.ashbyhq.com/hopae",
    "portalMode": "connector"
  },
  {
    "key": "hospitalpablotobonuribehptu",
    "company": "Hospital Pablo Tobón Uribe (HPTU)",
    "portalUrl": "https://www.magneto365.com/co/empresas/hospital-pablo-tobon-uribe/empleos",
    "portalMode": "connector"
  },
  {
    "key": "hostempresarial",
    "company": "Host Empresarial",
    "portalUrl": "https://hostempresarial.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "hostingcom",
    "company": "hosting.com",
    "portalUrl": "https://jobs.workable.com/company/4MZcPwajbQG8LhvBPrdg4B/jobs-at-hosting.com",
    "portalMode": "connector"
  },
  {
    "key": "hourly",
    "company": "Hourly, Inc.",
    "portalUrl": "https://jobs.workable.com/company/taaU1KSysS8m9srqwtvUTG/jobs-at-hourly%2C-inc.",
    "portalMode": "connector"
  },
  {
    "key": "housebuyersofamerica",
    "company": "House Buyers of America, Inc.",
    "portalUrl": "https://job-boards.greenhouse.io/housebuyersofamerica?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "hp",
    "company": "HP",
    "portalUrl": "https://hp.eightfold.ai/careers?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "hubspot",
    "company": "HubSpot",
    "portalUrl": "https://job-boards.greenhouse.io/hubspotjobs?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "huge",
    "company": "Huge",
    "portalUrl": "https://job-boards.greenhouse.io/hugeinc?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "humanresourcesseleccionyseguridad",
    "company": "Human Resources (Selección y Seguridad)",
    "portalUrl": "https://seleccionyseguridad.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "hustlermarketing",
    "company": "Hustler Marketing",
    "portalUrl": "https://apply.workable.com/hustler-marketing/",
    "portalMode": "connector"
  },
  {
    "key": "huzzle",
    "company": "Huzzle",
    "portalUrl": "https://jobs.workable.com/company/q8XZUz5eKvSDbN5c7UDWyA/jobs-at-huzzle",
    "portalMode": "connector"
  },
  {
    "key": "hv",
    "company": "Hv",
    "portalUrl": "https://hv.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "hybrytec",
    "company": "HYBRYTEC S.A.S.",
    "portalUrl": "https://hybrytec.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "hyperguest",
    "company": "HyperGuest",
    "portalUrl": "https://www.comeet.com/jobs/hyperguest/09.00B",
    "portalMode": "unsupported"
  },
  {
    "key": "ibero",
    "company": "Ibero",
    "portalUrl": "https://ibero.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ibm",
    "company": "IBM",
    "portalUrl": "https://www.ibm.com/careers/search?field_keyword_05[0]=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "icbd",
    "company": "ICBD",
    "portalUrl": "https://jobs.workable.com/company/gby45d8qJ1drAhkU976iUE/jobs-at-icbd",
    "portalMode": "connector"
  },
  {
    "key": "icein",
    "company": "Icein",
    "portalUrl": "https://icein.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "iconplc",
    "company": "ICON plc",
    "portalUrl": "https://icon.wd3.myworkdayjobs.com/broadbean_external?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ideals",
    "company": "iDeals",
    "portalUrl": "https://jobs.ashbyhq.com/ideals",
    "portalMode": "connector"
  },
  {
    "key": "ieuniversity",
    "company": "IE University",
    "portalUrl": "https://careers-ieedu.icims.com/jobs/search?ss=1&searchKeyword=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "igs",
    "company": "Igs",
    "portalUrl": "https://igs.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "igtsolutions",
    "company": "IGT Solutions",
    "portalUrl": "https://igtsolutions-iadriz.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/IGTCareers/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "ikeasistencia",
    "company": "Iké Asistencia",
    "portalUrl": "https://ike.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ikea",
    "company": "IKEA Colombia",
    "portalUrl": "https://jobs.airavirtual.com/ikea_chile",
    "portalMode": "unsupported"
  },
  {
    "key": "illumio",
    "company": "Illumio",
    "portalUrl": "https://jobs.ashbyhq.com/illumio",
    "portalMode": "connector"
  },
  {
    "key": "ilumaalliance",
    "company": "Iluma Alliance",
    "portalUrl": "https://ilumaalliance.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "imagemaker",
    "company": "Imagemaker",
    "portalUrl": "https://imagemaker.pinpointhq.com/",
    "portalMode": "connector"
  },
  {
    "key": "immilandcanada",
    "company": "Immiland Canada",
    "portalUrl": "https://jobs.lever.co/immiland-canada-inc",
    "portalMode": "connector"
  },
  {
    "key": "impactclients",
    "company": "Impact Clients",
    "portalUrl": "https://jobs.workable.com/company/e8huWiUTpNb97hbTrxTGBr/jobs-at-impact-clients",
    "portalMode": "connector"
  },
  {
    "key": "impadoc",
    "company": "IMPADOC S.A.",
    "portalUrl": "https://impadoc.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "impocoma",
    "company": "Impocoma",
    "portalUrl": "https://clusterlogistico.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "inallmedia",
    "company": "In All Media",
    "portalUrl": "https://inallmedia-llc.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "inbeatagency",
    "company": "inBeat Agency",
    "portalUrl": "https://jobs.ashbyhq.com/inbeat-agency",
    "portalMode": "connector"
  },
  {
    "key": "incall",
    "company": "INCALL S.A.S.",
    "portalUrl": "https://incall.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "indrive",
    "company": "inDrive",
    "portalUrl": "https://indrive.pinpointhq.com/",
    "portalMode": "connector"
  },
  {
    "key": "inducascos",
    "company": "Inducascos",
    "portalUrl": "https://www.magneto365.com/co/empresas/inducascos/empleos",
    "portalMode": "connector"
  },
  {
    "key": "indumarg",
    "company": "Indumarg",
    "portalUrl": "https://proingra.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "inetum",
    "company": "Inetum",
    "portalUrl": "https://jobs.smartrecruiters.com/Inetum2?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "inevent",
    "company": "InEvent",
    "portalUrl": "https://ineventapp.hire.trakstar.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "infoquest",
    "company": "Infoquest",
    "portalUrl": "https://jobs.workable.com/company/msxARDC6vQySmspZzsoEL8/jobs-at-infoquest",
    "portalMode": "connector"
  },
  {
    "key": "infraestructurayserviciosdecolombia",
    "company": "Infraestructura Y Servicios De Colombia S.A.S.",
    "portalUrl": "https://infraestructura.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "infuse",
    "company": "INFUSE",
    "portalUrl": "https://job-boards.greenhouse.io/infuse?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ingetec",
    "company": "Ingetec SAS",
    "portalUrl": "https://www.magneto365.com/co/empresas/ingetec/empleos",
    "portalMode": "connector"
  },
  {
    "key": "ingeurbe",
    "company": "INGEURBE S.A.S.",
    "portalUrl": "https://ingeurbe.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ingrammicro",
    "company": "INGRAM MICRO S.A.S.",
    "portalUrl": "https://ingrammicro.wd5.myworkdayjobs.com/IngramMicro?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ingredion",
    "company": "INGREDION COLOMBIA S.A.",
    "portalUrl": "https://ingredion.wd1.myworkdayjobs.com/IngredionCareers",
    "portalMode": "connector"
  },
  {
    "key": "inhaus",
    "company": "INHAUS",
    "portalUrl": "https://inhaus.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "inmobiliariaarenas",
    "company": "Inmobiliaria Arenas",
    "portalUrl": "https://grupoarenas.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "innovaflora",
    "company": "Innovaflora Colombia",
    "portalUrl": "https://innovaflora.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "innovateq",
    "company": "INNOVATEQ S.A.S.",
    "portalUrl": "https://innovateq.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "insense",
    "company": "Insense",
    "portalUrl": "https://insense.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "insideouthiring",
    "company": "Inside Out Hiring",
    "portalUrl": "https://insideouthiring.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "insiderone",
    "company": "Insider One",
    "portalUrl": "https://jobs.lever.co/insiderone",
    "portalMode": "connector"
  },
  {
    "key": "insightassurance",
    "company": "Insight Assurance",
    "portalUrl": "https://jobs.workable.com/company/tiYi7uR1Mvm7uPRAjgApt5/jobs-at-insight-assurance",
    "portalMode": "connector"
  },
  {
    "key": "institutodelcorazongrupoicor",
    "company": "Instituto del Corazón - Grupo ICOR",
    "portalUrl": "https://www.magneto365.com/co/empresas/instituto-del-corazon/empleos",
    "portalMode": "connector"
  },
  {
    "key": "instructure",
    "company": "Instructure",
    "portalUrl": "https://jobs.ashbyhq.com/instructure",
    "portalMode": "connector"
  },
  {
    "key": "intcomex",
    "company": "Intcomex",
    "portalUrl": "https://wd1.myworkdaysite.com/recruiting/intcomex/intcomex?q=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "intellect",
    "company": "Intellect",
    "portalUrl": "https://jobs.workable.com/company/gUu7nrQ6K72YJ3XfGtkh5L/jobs-at-intellect",
    "portalMode": "connector"
  },
  {
    "key": "interamericandevelopmentbankidbbid",
    "company": "Inter-American Development Bank (IDB / BID)",
    "portalUrl": "https://jobs.iadb.org/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "intergotelecom",
    "company": "Intergo Telecom Ltd",
    "portalUrl": "https://jobs.workable.com/company/d2asTfBtmcQrhBifevxg96/jobs-at-intergo-telecom-ltd",
    "portalMode": "connector"
  },
  {
    "key": "internationalcommitteeoftheredcrossicrc",
    "company": "International Committee of the Red Cross (ICRC)",
    "portalUrl": "https://careers.icrc.org/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "internationalrescuecommitteeirc",
    "company": "International Rescue Committee (IRC)",
    "portalUrl": "https://theirc.wd1.myworkdayjobs.com/External_Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "interscripts",
    "company": "InterScripts",
    "portalUrl": "https://interscriptsus.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "intetics",
    "company": "Intetics",
    "portalUrl": "https://jobs.workable.com/company/gDvZSRWtedxcHZawvZWQAz/jobs-at-intetics",
    "portalMode": "connector"
  },
  {
    "key": "intuitionmachines",
    "company": "Intuition Machines, Inc.",
    "portalUrl": "https://jobs.workable.com/company/ix7jhWd4JnugmXDK5RaQSZ/jobs-at-intuition-machines%2C-inc.",
    "portalMode": "connector"
  },
  {
    "key": "inverlink",
    "company": "INVERLINK S.A.S.",
    "portalUrl": "https://inverlink.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "invermetros",
    "company": "Invermetros SAS",
    "portalUrl": "https://invermetros.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "invesa",
    "company": "Invesa",
    "portalUrl": "https://www.magneto365.com/co/empresas/invesa/empleos",
    "portalMode": "connector"
  },
  {
    "key": "ipsen",
    "company": "Ipsen",
    "portalUrl": "https://ipsen.wd103.myworkdayjobs.com/Ipsen_Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "iqvia",
    "company": "IQVIA",
    "portalUrl": "https://iqvia.wd1.myworkdayjobs.com/IQVIA?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "iriscompaniadefinanciamiento",
    "company": "Iris Compañía De Financiamiento",
    "portalUrl": "https://iris.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ironmountain",
    "company": "Iron Mountain",
    "portalUrl": "https://ironmountain.wd5.myworkdayjobs.com/iron-mountain-jobs?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "isainterconexionelectrica",
    "company": "ISA (Interconexión Eléctrica S.A.)",
    "portalUrl": "https://www.magneto365.com/co/empresas/isa/empleos",
    "portalMode": "connector"
  },
  {
    "key": "ixllearning",
    "company": "IXL Learning",
    "portalUrl": "https://job-boards.greenhouse.io/ixllearning?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "jsheld",
    "company": "J.S. Held LLC",
    "portalUrl": "https://jobs.smartrecruiters.com/jsheldllc?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "jalasoft",
    "company": "Jalasoft",
    "portalUrl": "https://apply.workable.com/jalasoft/",
    "portalMode": "connector"
  },
  {
    "key": "janie",
    "company": "Janie",
    "portalUrl": "https://jobs.gem.com/janie",
    "portalMode": "unsupported"
  },
  {
    "key": "jeeves",
    "company": "Jeeves",
    "portalUrl": "https://jobs.lever.co/tryjeeves",
    "portalMode": "connector"
  },
  {
    "key": "jeronimomartinscolombiatiendasara",
    "company": "Jerónimo Martins Colombia (Tiendas Ara)",
    "portalUrl": "https://careers.jeronimomartins.com/Ara/go/Ara-Tiendas/8976555/",
    "portalMode": "connector"
  },
  {
    "key": "jgb",
    "company": "JGB S.A.",
    "portalUrl": "https://jgbsa.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "jobandtalent",
    "company": "Jobandtalent",
    "portalUrl": "https://jobs.lever.co/jobandtalent",
    "portalMode": "connector"
  },
  {
    "key": "jobi",
    "company": "JOBI",
    "portalUrl": "https://jobs.workable.com/company/tffU2jzs9EdPFTkYjBLG8a/jobs-at-jobi",
    "portalMode": "connector"
  },
  {
    "key": "jobsity",
    "company": "Jobsity",
    "portalUrl": "https://cc-jobs-jobsity.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "johnsonjohnson",
    "company": "Johnson & Johnson",
    "portalUrl": "https://jj.wd5.myworkdayjobs.com/JJ?locations=de2274e8874e1001ca7715563b560000&locations=b7ec5694ba561001cb1661bcc4050000",
    "portalMode": "connector"
  },
  {
    "key": "johnsoncontrols",
    "company": "Johnson Controls",
    "portalUrl": "https://jci.wd5.myworkdayjobs.com/JCI?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "joinready",
    "company": "Join Ready",
    "portalUrl": "https://joinready.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "jolifoods",
    "company": "Joli Foods",
    "portalUrl": "https://joli.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "jove",
    "company": "JoVE",
    "portalUrl": "https://apply.workable.com/jove/",
    "portalMode": "connector"
  },
  {
    "key": "joyco",
    "company": "Joyco Sas Bic",
    "portalUrl": "https://joyco.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "jpmorganchase",
    "company": "JPMorgan Chase",
    "portalUrl": "https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "justo",
    "company": "Justo",
    "portalUrl": "https://getjusto.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "kala",
    "company": "KALA COLOMBIA S.A.S.",
    "portalUrl": "https://kala.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "kalam",
    "company": "Kalam",
    "portalUrl": "https://kalam.freshteam.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "kalley",
    "company": "Kalley",
    "portalUrl": "https://www.magneto365.com/co/empresas/kalley/empleos",
    "portalMode": "connector"
  },
  {
    "key": "kaseya",
    "company": "Kaseya",
    "portalUrl": "https://job-boards.greenhouse.io/kaseya?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "kastechcanada",
    "company": "Kastech Canada",
    "portalUrl": "https://kastech-canada-inc.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "kawak",
    "company": "Kawak",
    "portalUrl": "https://kawak.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "kayzen",
    "company": "Kayzen",
    "portalUrl": "https://job-boards.greenhouse.io/kayzen?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "keen",
    "company": "Keen",
    "portalUrl": "https://jobs.workable.com/company/qKJ9ksYcwBKfKd19SqQwPW/jobs-at-keen",
    "portalMode": "connector"
  },
  {
    "key": "kellanova",
    "company": "Kellanova",
    "portalUrl": "https://jobs.kellanova.com/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "kennyhabetzinjurylaw",
    "company": "Kenny Habetz Injury Law",
    "portalUrl": "https://jobs.workable.com/company/1kWwnfbzou2uDbm8jmN8Bv/jobs-at-kenny-habetz-injury-law",
    "portalMode": "connector"
  },
  {
    "key": "keralty",
    "company": "Keralty",
    "portalUrl": "https://uneteakeralty.keralty.com/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "keyrus",
    "company": "Keyrus Colombia",
    "portalUrl": "https://keyruscolombia.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "keywordsstudios",
    "company": "Keywords Studios",
    "portalUrl": "https://jobs.workable.com/company/4gx3TSCoJfcwg2nwkeH9cr/jobs-at-keywords-studios",
    "portalMode": "connector"
  },
  {
    "key": "kimberlyclark",
    "company": "Kimberly-Clark",
    "portalUrl": "https://kimberlyclark.wd1.myworkdayjobs.com/GLOBAL?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "kinku",
    "company": "Kinku",
    "portalUrl": "https://kinku.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "kittyspout",
    "company": "KittySpout",
    "portalUrl": "https://jobs.workable.com/company/sHYrP1dtaWQ8WyRNn3nUSx/jobs-at-kittyspout",
    "portalMode": "connector"
  },
  {
    "key": "knaufsouthamerica",
    "company": "Knauf South America (Colombia)",
    "portalUrl": "https://empleosknaufsouthamerica.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "koa",
    "company": "Koa",
    "portalUrl": "https://koa.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "kodland",
    "company": "Kodland",
    "portalUrl": "https://kodland.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "koenpack",
    "company": "KOEN PACK COLOMBIA S.A.S.",
    "portalUrl": "https://koenpack.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "koinlimited",
    "company": "Koin Limited",
    "portalUrl": "https://jobs.workable.com/company/kp5CJbRkbBsHhBibLnwox4/jobs-at-koin-limited",
    "portalMode": "connector"
  },
  {
    "key": "kojo",
    "company": "Kojo",
    "portalUrl": "https://jobs.ashbyhq.com/Kojo",
    "portalMode": "connector"
  },
  {
    "key": "kpler",
    "company": "Kpler",
    "portalUrl": "https://jobs.lever.co/kpler",
    "portalMode": "connector"
  },
  {
    "key": "kpmg",
    "company": "KPMG Colombia",
    "portalUrl": "https://www.magneto365.com/co/empresas/kpmg/empleos",
    "portalMode": "connector"
  },
  {
    "key": "krakenpayward",
    "company": "Kraken (Payward)",
    "portalUrl": "https://jobs.ashbyhq.com/payward",
    "portalMode": "connector"
  },
  {
    "key": "kroll",
    "company": "Kroll",
    "portalUrl": "https://hcxs.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "kuehnenagel",
    "company": "Kuehne+Nagel",
    "portalUrl": "https://jobs.kuehne-nagel.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "kyndryl",
    "company": "Kyndryl Colombia",
    "portalUrl": "https://www.kyndryl.com/us/en/about-us/careers",
    "portalMode": "connector"
  },
  {
    "key": "loreal",
    "company": "L'Oréal",
    "portalUrl": "https://careers.loreal.com/en/search-jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "lafedistribucionesmedicas",
    "company": "La Fe Distribuciones Medicas",
    "portalUrl": "https://lafedm.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "lalonjaelgremioinmobiliario",
    "company": "La Lonja, El Gremio Inmobiliario",
    "portalUrl": "https://somoslonja.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "laboratoriosecar",
    "company": "LABORATORIOS ECAR S.A.",
    "portalUrl": "https://ecar.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "laboratorioslegrand",
    "company": "LABORATORIOS LEGRAND S.A.",
    "portalUrl": "https://laboratorioslegrand.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "laboratoriossiegfried",
    "company": "LABORATORIOS SIEGFRIED S.A.S.",
    "portalUrl": "https://siegfried.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "lago",
    "company": "Lago",
    "portalUrl": "https://jobs.workable.com/company/fLBK8dBBYxkHwkj9pperGP/jobs-at-lago",
    "portalMode": "connector"
  },
  {
    "key": "latamcent",
    "company": "LatamCent",
    "portalUrl": "https://jobs.ashbyhq.com/LatamCent",
    "portalMode": "connector"
  },
  {
    "key": "lateralgroup",
    "company": "Lateral Group",
    "portalUrl": "https://careers.lateralgroup.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "latexport",
    "company": "LATEXPORT S.A.S.",
    "portalUrl": "https://latexport.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "lawofficesofsabrinali",
    "company": "Law Offices of Sabrina Li",
    "portalUrl": "https://jobs.workable.com/company/oCxnMXrHjiF7RLTwJSKKuZ/jobs-at-law-offices-of-sabrina-li",
    "portalMode": "connector"
  },
  {
    "key": "lawnstarter",
    "company": "LawnStarter",
    "portalUrl": "https://apply.workable.com/lawnstarter/",
    "portalMode": "connector"
  },
  {
    "key": "lbx",
    "company": "LBX",
    "portalUrl": "https://jobs.workable.com/company/rLAhkzFYXiifBp55iKe53S/jobs-at-lbx",
    "portalMode": "connector"
  },
  {
    "key": "lcieducationlasallecollegebogota",
    "company": "LCI Education (LaSalle College Bogotá)",
    "portalUrl": "https://jobs.dayforcehcm.com/es-MX/lci/collcieducationspanish/jobs/24606",
    "portalMode": "unsupported"
  },
  {
    "key": "leal",
    "company": "Leal",
    "portalUrl": "https://jobs.smartrecruiters.com/leal1?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "leansolutionsgroup",
    "company": "Lean Solutions Group",
    "portalUrl": "https://jobs.jobvite.com/leantechio/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "learningtechnologiesgroupltgopenlms",
    "company": "Learning Technologies Group (LTG / Open LMS)",
    "portalUrl": "https://ltg.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "lenovo",
    "company": "Lenovo",
    "portalUrl": "https://jobs.lenovo.com/en_US/careers/SearchJobs/Colombia",
    "portalMode": "connector"
  },
  {
    "key": "leonisa",
    "company": "Leonisa",
    "portalUrl": "https://www.magneto365.com/co/empresas/leonisa/empleos",
    "portalMode": "connector"
  },
  {
    "key": "lgconsultores",
    "company": "LG Consultores",
    "portalUrl": "https://lgconsultores.hiringroom.com/portal",
    "portalMode": "unsupported"
  },
  {
    "key": "libertexgroup",
    "company": "Libertex Group",
    "portalUrl": "https://jobs.workable.com/company/hsoUCQoFFRerzg3FyrCTqf/jobs-at-libertex-group",
    "portalMode": "connector"
  },
  {
    "key": "lifeacademy",
    "company": "Life Academy",
    "portalUrl": "https://jobs.workable.com/company/fRMDpdaWKbyJCJ3jZxVByL/jobs-at-life-academy",
    "portalMode": "connector"
  },
  {
    "key": "liftedupwork",
    "company": "Lifted (Upwork)",
    "portalUrl": "https://jobs.smartrecruiters.com/LiftedanUpworkCompany?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "lighthouseai",
    "company": "LighthouseAI",
    "portalUrl": "https://ats.rippling.com/lighthouseai-careers/jobs",
    "portalMode": "connector"
  },
  {
    "key": "lilt",
    "company": "Lilt",
    "portalUrl": "https://jobs.ashbyhq.com/lilt-production",
    "portalMode": "connector"
  },
  {
    "key": "limitlessagency",
    "company": "Limitless Agency",
    "portalUrl": "https://apply.workable.com/limitless-agency/",
    "portalMode": "connector"
  },
  {
    "key": "linqia",
    "company": "Linqia",
    "portalUrl": "https://job-boards.greenhouse.io/linqia?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "lionbridge",
    "company": "Lionbridge",
    "portalUrl": "https://jobs.eu.lever.co/lionbridge",
    "portalMode": "connector"
  },
  {
    "key": "liquitech",
    "company": "Liquitech",
    "portalUrl": "https://liquitech.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "livenationentertainmentticketmaster",
    "company": "Live Nation Entertainment (Ticketmaster)",
    "portalUrl": "https://livenation.wd503.myworkdayjobs.com/TMExternalSite?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "livefront",
    "company": "Livefront",
    "portalUrl": "https://job-boards.greenhouse.io/livefront?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "lloredacamachoco",
    "company": "Lloreda Camacho & Co.",
    "portalUrl": "https://lloredacamacho.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "logicalislatam",
    "company": "Logicalis Latam",
    "portalUrl": "https://vacanteslogicalislatam.gupy.io/",
    "portalMode": "link_only"
  },
  {
    "key": "loiusdreyfuscompany",
    "company": "LOIUS DREYFUS COMPANY COLOMBIA S.A.S.",
    "portalUrl": "https://jobs.smartrecruiters.com/LouisDreyfusCompany?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "loyalguru",
    "company": "Loyal Guru",
    "portalUrl": "https://jobs.loyal.guru/jobs",
    "portalMode": "connector"
  },
  {
    "key": "lulobank",
    "company": "Lulobank",
    "portalUrl": "https://lulobank.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "lumlogistics",
    "company": "Lum Logistics SAS",
    "portalUrl": "https://lum.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "lumimeds",
    "company": "LumiMeds",
    "portalUrl": "https://job-boards.greenhouse.io/lumimeds?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "luseo",
    "company": "Luseo Colombia",
    "portalUrl": "https://luseogroup.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "luxdecorcollection",
    "company": "Lux Decor Collection",
    "portalUrl": "https://luxdecorcollection.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "luxurypresence",
    "company": "Luxury Presence",
    "portalUrl": "https://jobs.lever.co/luxurypresence",
    "portalMode": "connector"
  },
  {
    "key": "lyra",
    "company": "Lyra",
    "portalUrl": "https://lyra.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "mrselectiva",
    "company": "M&r Selectiva SAS",
    "portalUrl": "https://selectivamyr.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "maderkit",
    "company": "MADERKIT S.A.",
    "portalUrl": "https://maderkit.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "maersk",
    "company": "Maersk",
    "portalUrl": "https://maersk.wd3.myworkdayjobs.com/Maersk_Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "magaerospace",
    "company": "MAG Aerospace",
    "portalUrl": "https://careers-magaero.icims.com/jobs/search?ss=1&searchKeyword=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "magic",
    "company": "Magic",
    "portalUrl": "https://magic.pinpointhq.com/",
    "portalMode": "connector"
  },
  {
    "key": "makailabs",
    "company": "Makai Labs",
    "portalUrl": "https://jobs.ashbyhq.com/makai-labs",
    "portalMode": "connector"
  },
  {
    "key": "mangonelawfirm",
    "company": "Mangone Law Firm",
    "portalUrl": "https://jobs.workable.com/company/sSdJqFtg5CgEb81jt6qxjH/jobs-at-mangone-law-firm",
    "portalMode": "connector"
  },
  {
    "key": "mapei",
    "company": "Mapei",
    "portalUrl": "https://fa-elhu-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "maper",
    "company": "MAPER S.A.S.",
    "portalUrl": "https://maper.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "marathontalent",
    "company": "Marathon Talent",
    "portalUrl": "https://apply.workable.com/marathon-talent/",
    "portalMode": "connector"
  },
  {
    "key": "marco",
    "company": "Marco",
    "portalUrl": "https://jobs.ashbyhq.com/marcohire",
    "portalMode": "connector"
  },
  {
    "key": "markerio",
    "company": "Marker.io",
    "portalUrl": "https://jobs.workable.com/company/kjUHqF9rMfuTF9dgnxoo4u/jobs-at-marker.io",
    "portalMode": "connector"
  },
  {
    "key": "marriottinternational",
    "company": "Marriott International",
    "portalUrl": "https://ejwl.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "marsh",
    "company": "Marsh",
    "portalUrl": "https://careers.marsh.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "masglobalconsulting",
    "company": "MAS Global Consulting",
    "portalUrl": "https://apply.clearcompany.com/masglobalconsulting",
    "portalMode": "unsupported"
  },
  {
    "key": "masabi",
    "company": "Masabi",
    "portalUrl": "https://jobs.ashbyhq.com/masabi",
    "portalMode": "connector"
  },
  {
    "key": "masayaoperations",
    "company": "Masaya Operations SAS",
    "portalUrl": "https://masaya.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "mascotte",
    "company": "Mascotte",
    "portalUrl": "https://apply.workable.com/mascotte/",
    "portalMode": "connector"
  },
  {
    "key": "masonsmeatslimited",
    "company": "Masons Meats Limited",
    "portalUrl": "https://jobs.workable.com/company/iq6NyNYrarjeVcdKeuo1Km/jobs-at-masons-meats-limited",
    "portalMode": "connector"
  },
  {
    "key": "masser",
    "company": "Masser",
    "portalUrl": "https://www.magneto365.com/co/empresas/masser/empleos",
    "portalMode": "connector"
  },
  {
    "key": "massiverocket",
    "company": "Massive Rocket",
    "portalUrl": "https://jobs.lever.co/massive-rocket",
    "portalMode": "connector"
  },
  {
    "key": "mastercard",
    "company": "Mastercard",
    "portalUrl": "https://mastercard.wd1.myworkdayjobs.com/CorporateCareers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "matrixglobalmatrixifs",
    "company": "Matrix Global (Matrix IFS)",
    "portalUrl": "https://www.comeet.com/jobs/matrix-ifs/19.00F",
    "portalMode": "unsupported"
  },
  {
    "key": "maxibienes",
    "company": "MAXIBIENES S.A.S.",
    "portalUrl": "https://maxibienes.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "mayaguez",
    "company": "MAYAGUEZ S.A.",
    "portalUrl": "https://mayaguez.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "mckinseycompany",
    "company": "McKinsey & Company",
    "portalUrl": "https://www.mckinsey.com/careers/search-jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "mct",
    "company": "MCT S.A.S.",
    "portalUrl": "https://mct.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "mediabrands",
    "company": "Mediabrands",
    "portalUrl": "https://job-boards.greenhouse.io/mediabrands?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "medic",
    "company": "MEDIC COLOMBIA S.A.S.",
    "portalUrl": "https://medic.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "medipiel",
    "company": "Medipiel",
    "portalUrl": "https://www.magneto365.com/co/empresas/medipiel/empleos",
    "portalMode": "connector"
  },
  {
    "key": "medisonpharma",
    "company": "Medison Pharma",
    "portalUrl": "https://www.comeet.com/jobs/medison/67.00A",
    "portalMode": "unsupported"
  },
  {
    "key": "medtronic",
    "company": "Medtronic",
    "portalUrl": "https://medtronic.wd1.myworkdayjobs.com/MedtronicCareers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "megalifesciencesmegawecare",
    "company": "Mega Lifesciences (Mega We Care)",
    "portalUrl": "https://mega.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "megacomercial",
    "company": "MEGACOMERCIAL S.A.S.",
    "portalUrl": "https://megacomercial.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "megalabs",
    "company": "Megalabs",
    "portalUrl": "https://megalabs.wd12.myworkdayjobs.com/externo?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "mensula",
    "company": "MENSULA S.A.S",
    "portalUrl": "https://www.magneto365.com/co/empresas/mensula/empleos",
    "portalMode": "connector"
  },
  {
    "key": "mercadolibre",
    "company": "Mercado Libre",
    "portalUrl": "https://mercadolibre.eightfold.ai/careers?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "merckkgaa",
    "company": "Merck KGaA",
    "portalUrl": "https://careers.merckgroup.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "mercycorps",
    "company": "Mercycorps",
    "portalUrl": "https://jobs.jobvite.com/prosperglobal/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "mesh",
    "company": "Mesh",
    "portalUrl": "https://job-boards.greenhouse.io/mesh?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "messer",
    "company": "Messer Colombia",
    "portalUrl": "https://messercolombia.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "metabase",
    "company": "Metabase",
    "portalUrl": "https://jobs.lever.co/metabase",
    "portalMode": "connector"
  },
  {
    "key": "metlife",
    "company": "MetLife Colombia",
    "portalUrl": "https://www.metlifecareers.com/es_ES/ml/SearchJobs/Colombia",
    "portalMode": "connector"
  },
  {
    "key": "metova",
    "company": "Metova",
    "portalUrl": "https://jobs.workable.com/company/wzvyzEZs61pBxGQNMGpKCh/jobs-at-metova",
    "portalMode": "connector"
  },
  {
    "key": "metroveincenters",
    "company": "Metro Vein Centers",
    "portalUrl": "https://job-boards.greenhouse.io/metroveincenters?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "mibanco",
    "company": "Mibanco Colombia",
    "portalUrl": "https://www.magneto365.com/co/empresas/mibanco/empleos",
    "portalMode": "connector"
  },
  {
    "key": "miceluco",
    "company": "MiCelu.co",
    "portalUrl": "https://gh-micelu.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "microsoft",
    "company": "Microsoft",
    "portalUrl": "https://apply.careers.microsoft.com/careers?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "midea",
    "company": "Midea",
    "portalUrl": "https://midea.hire.trakstar.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "mimica",
    "company": "Mimica",
    "portalUrl": "https://jobs.ashbyhq.com/mimica",
    "portalMode": "connector"
  },
  {
    "key": "minervafoods",
    "company": "Minerva Foods Colombia",
    "portalUrl": "https://minervafoods-colombia.gupy.io/",
    "portalMode": "link_only"
  },
  {
    "key": "minka",
    "company": "Minka",
    "portalUrl": "https://jobs.workable.com/company/18u7AUwJs9PoEQ2UHeycdc/jobs-at-minka",
    "portalMode": "connector"
  },
  {
    "key": "minut",
    "company": "Minut",
    "portalUrl": "https://minut.jobs.personio.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "miratech",
    "company": "Miratech",
    "portalUrl": "https://jobs.smartrecruiters.com/Miratech1?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "miro",
    "company": "Miro",
    "portalUrl": "https://job-boards.greenhouse.io/realtimeboardglobal?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "missioninbox",
    "company": "Mission Inbox",
    "portalUrl": "https://jobs.workable.com/company/cdC9tYJjJ8Lh3R9j32qJas/jobs-at-mission-inbox",
    "portalMode": "connector"
  },
  {
    "key": "mistral",
    "company": "Mistral",
    "portalUrl": "https://mistralencasa.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "mmsholdings",
    "company": "MMS Holdings",
    "portalUrl": "https://mmsholdingsinc.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "moabits",
    "company": "Moabits",
    "portalUrl": "https://moabits.jobs.personio.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "modak",
    "company": "Modak",
    "portalUrl": "https://modak-live.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "modernit",
    "company": "Modern IT",
    "portalUrl": "https://jobs.workable.com/company/86c3eKKpiEp8g4uMTgTscd/jobs-at-modern-it",
    "portalMode": "connector"
  },
  {
    "key": "moduscreate",
    "company": "Modus Create",
    "portalUrl": "https://job-boards.greenhouse.io/moduscreate?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "moffattnichol",
    "company": "Moffatt & Nichol",
    "portalUrl": "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=4c9b5572-11d3-4da0-8092-712e81e614b9&ccId=19000101_000001",
    "portalMode": "unsupported"
  },
  {
    "key": "mondelezinternational",
    "company": "Mondelēz International",
    "portalUrl": "https://wd3.myworkdaysite.com/recruiting/mdlz/External?q=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "monks",
    "company": "Monks",
    "portalUrl": "https://job-boards.greenhouse.io/monks?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "moovx",
    "company": "Moovx",
    "portalUrl": "https://jobs.ashbyhq.com/moovx",
    "portalMode": "connector"
  },
  {
    "key": "moreproducts",
    "company": "MORE PRODUCTS S.A.S.",
    "portalUrl": "https://moreproducts.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "motaengil",
    "company": "Mota-Engil",
    "portalUrl": "https://careers.mota-engil.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "motomart",
    "company": "MOTO MART S.A.",
    "portalUrl": "https://motomart.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "motorolasolutions",
    "company": "Motorola Solutions",
    "portalUrl": "https://motorolasolutions.wd5.myworkdayjobs.com/Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "moxie",
    "company": "Moxie",
    "portalUrl": "https://jobs.ashbyhq.com/moxie",
    "portalMode": "connector"
  },
  {
    "key": "msdmerckco",
    "company": "MSD (Merck & Co.)",
    "portalUrl": "https://msd.wd5.myworkdayjobs.com/SearchJobs?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "mslgroup",
    "company": "Msl Group",
    "portalUrl": "https://mslgroup.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "mtspanama",
    "company": "MTS Panamá",
    "portalUrl": "https://mts.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "muevefontibon",
    "company": "Mueve Fontibón SAS",
    "portalUrl": "https://mueve.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "multiplica",
    "company": "Multiplica",
    "portalUrl": "https://apply.workable.com/multiplicaa/",
    "portalMode": "connector"
  },
  {
    "key": "mural",
    "company": "Mural",
    "portalUrl": "https://jobs.ashbyhq.com/careers.mural",
    "portalMode": "connector"
  },
  {
    "key": "muttdata",
    "company": "Mutt Data",
    "portalUrl": "https://jobs.lever.co/muttdata",
    "portalMode": "connector"
  },
  {
    "key": "myherova",
    "company": "My Hero VA",
    "portalUrl": "https://my-hero-va.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "myitcrew",
    "company": "My IT Crew",
    "portalUrl": "https://myitcrew.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "mysigrid",
    "company": "MySigrid",
    "portalUrl": "https://jobs.workable.com/company/idK5M59pMESSkFHH1r7w7G/jobs-at-mysigrid",
    "portalMode": "connector"
  },
  {
    "key": "mysticfoods",
    "company": "Mystic Foods SAS",
    "portalUrl": "https://mystic.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "nix",
    "company": "N-iX",
    "portalUrl": "https://job-boards.greenhouse.io/nix?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "nacrecapital",
    "company": "Nacre Capital",
    "portalUrl": "https://jobs.workable.com/company/8rWSxRWEU6b9TEpdx1KtdS/jobs-at-nacre-capital",
    "portalMode": "connector"
  },
  {
    "key": "nafnaf",
    "company": "NAF NAF",
    "portalUrl": "https://www.magneto365.com/co/empresas/naf-naf/empleos",
    "portalMode": "connector"
  },
  {
    "key": "natura",
    "company": "Natura",
    "portalUrl": "https://natura.wd501.myworkdayjobs.com/NaturaCarreiras?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "neostella",
    "company": "Neostella",
    "portalUrl": "https://jobs.workable.com/company/kmaCqFjEenaoPf3ibTc6au/jobs-at-neostella",
    "portalMode": "connector"
  },
  {
    "key": "neowork",
    "company": "NeoWork",
    "portalUrl": "https://apply.workable.com/neowork/",
    "portalMode": "connector"
  },
  {
    "key": "nequi",
    "company": "Nequi",
    "portalUrl": "https://lapipolnequi.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "nestle",
    "company": "Nestlé",
    "portalUrl": "https://www.nestle.com.co/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "netafim",
    "company": "Netafim",
    "portalUrl": "https://www.comeet.com/jobs/netafim/B7.002",
    "portalMode": "unsupported"
  },
  {
    "key": "netpartnersinternational",
    "company": "NetPartners International",
    "portalUrl": "https://jobs.smartrecruiters.com/netpartnersinternational?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "netskope",
    "company": "Netskope",
    "portalUrl": "https://job-boards.greenhouse.io/netskope?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "neuraflashpartofaccenture",
    "company": "NeuraFlash, Part of Accenture",
    "portalUrl": "https://job-boards.greenhouse.io/neuraflash?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "newstetic",
    "company": "New Stetic",
    "portalUrl": "https://newstetic.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "newfireglobalpartners",
    "company": "Newfire Global Partners",
    "portalUrl": "https://newfireglobal.pinpointhq.com/",
    "portalMode": "connector"
  },
  {
    "key": "newform",
    "company": "NewForm",
    "portalUrl": "https://jobs.ashbyhq.com/newform",
    "portalMode": "connector"
  },
  {
    "key": "ngenergy",
    "company": "Ng Energy",
    "portalUrl": "https://ngenergyintl.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "nielseniq",
    "company": "NielsenIQ",
    "portalUrl": "https://jobs.smartrecruiters.com/NielsenIQ?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "nilobrands",
    "company": "NILO BRANDS, INC.",
    "portalUrl": "https://jobs.workable.com/company/2Tv1VcijEyTP63S8kWLZDx/jobs-at-nilo-brands%2C-inc.",
    "portalMode": "connector"
  },
  {
    "key": "nimblegravity",
    "company": "Nimble Gravity",
    "portalUrl": "https://job-boards.greenhouse.io/nimblegravity?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ninjaone",
    "company": "NinjaOne",
    "portalUrl": "https://job-boards.greenhouse.io/ninjaone?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "niryu",
    "company": "NIR-YU",
    "portalUrl": "https://niryu.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "nokia",
    "company": "Nokia",
    "portalUrl": "https://fa-evmr-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "nortal",
    "company": "Nortal",
    "portalUrl": "https://job-boards.greenhouse.io/nortal?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "nortedigitallatam",
    "company": "Norte Digital LATAM",
    "portalUrl": "https://nortedigital.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "novartis",
    "company": "Novartis",
    "portalUrl": "https://www.novartis.com/careers/career-search",
    "portalMode": "unsupported"
  },
  {
    "key": "novatecsolutions",
    "company": "Novatec Solutions",
    "portalUrl": "https://novatec.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "nttdata",
    "company": "NTT DATA Colombia",
    "portalUrl": "https://careers.nttdata.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "nubank",
    "company": "Nubank",
    "portalUrl": "https://boards.greenhouse.io/nubank",
    "portalMode": "unsupported"
  },
  {
    "key": "nubankashby",
    "company": "Nubank (Ashby)",
    "portalUrl": "https://jobs.ashbyhq.com/nubank",
    "portalMode": "connector"
  },
  {
    "key": "nuvei",
    "company": "Nuvei",
    "portalUrl": "https://apply.workable.com/nuvei/",
    "portalMode": "connector"
  },
  {
    "key": "nvidia",
    "company": "NVIDIA",
    "portalUrl": "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite",
    "portalMode": "unsupported"
  },
  {
    "key": "nyxn",
    "company": "Nyxn Colombia",
    "portalUrl": "https://nyxn.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ocaglobal",
    "company": "OCA Global",
    "portalUrl": "https://ocaglobal.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "ocasa",
    "company": "OCASA",
    "portalUrl": "https://join.com/companies/ocasa",
    "portalMode": "unsupported"
  },
  {
    "key": "ocensa",
    "company": "Ocensa",
    "portalUrl": "https://jobs.airavirtual.com/ocensa",
    "portalMode": "unsupported"
  },
  {
    "key": "octaneai",
    "company": "Octane AI",
    "portalUrl": "https://jobs.workable.com/company/g8wzGZeBo6arKTnBSiHoFT/jobs-at-octane-ai",
    "portalMode": "connector"
  },
  {
    "key": "odiseacultura",
    "company": "Odisea Cultura",
    "portalUrl": "https://odisea-cultura.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "offerup",
    "company": "OfferUp",
    "portalUrl": "https://job-boards.greenhouse.io/offerup?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "okendo",
    "company": "Okendo",
    "portalUrl": "https://jobs.lever.co/okendo",
    "portalMode": "connector"
  },
  {
    "key": "okx",
    "company": "Okx",
    "portalUrl": "https://job-boards.greenhouse.io/okx?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "olartemoureasociados",
    "company": "Olarte Moure & Asociados S.A.S.",
    "portalUrl": "https://olartemoure.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "olillanos",
    "company": "Olillanos",
    "portalUrl": "https://olivosllanosorientales.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "omilia",
    "company": "Omilia",
    "portalUrl": "https://jobs.workable.com/company/irqcg2Ei5Eh9o9puKxRJUJ/jobs-at-omilia",
    "portalMode": "connector"
  },
  {
    "key": "omnicomglobalsolutions",
    "company": "Omnicom Global Solutions Colombia",
    "portalUrl": "https://ogscolombia.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "ondofinance",
    "company": "Ondo Finance",
    "portalUrl": "https://job-boards.greenhouse.io/ondofinance?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "oneworldglobalservices",
    "company": "One World Global Services",
    "portalUrl": "https://oneworldglobalservices.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "oneleet",
    "company": "Oneleet",
    "portalUrl": "https://jobs.ashbyhq.com/oneleet",
    "portalMode": "connector"
  },
  {
    "key": "oneroyal",
    "company": "OneRoyal",
    "portalUrl": "https://oneroyal.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "onespaworld",
    "company": "OneSpaWorld",
    "portalUrl": "https://osw.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "onetouchdirect",
    "company": "OneTouch Direct",
    "portalUrl": "https://jobs.workable.com/company/8YwgHgzrai8UsDMKXJQ6qV/jobs-at-onetouch-direct",
    "portalMode": "connector"
  },
  {
    "key": "onhires",
    "company": "OnHires",
    "portalUrl": "https://jobs.ashbyhq.com/onhires",
    "portalMode": "connector"
  },
  {
    "key": "oowlish",
    "company": "Oowlish",
    "portalUrl": "https://jobs.lever.co/oowlish",
    "portalMode": "connector"
  },
  {
    "key": "openfn",
    "company": "OpenFn",
    "portalUrl": "https://jobs.workable.com/company/kJFy6JcoFePfXLU2A3rW9s/jobs-at-openfn",
    "portalMode": "connector"
  },
  {
    "key": "operationary",
    "company": "Operationary",
    "portalUrl": "https://jobs.workable.com/company/j4PHoHHmGQQzuY9bjpAGZD/jobs-at-operationary",
    "portalMode": "connector"
  },
  {
    "key": "opperate",
    "company": "Opperate",
    "portalUrl": "https://jobs.workable.com/company/dTaUa2hzicnjxcWQEzPPNZ/jobs-at-opperate",
    "portalMode": "connector"
  },
  {
    "key": "optery",
    "company": "Optery",
    "portalUrl": "https://jobs.ashbyhq.com/optery",
    "portalMode": "connector"
  },
  {
    "key": "optisalud",
    "company": "Optisalud",
    "portalUrl": "https://optisalud.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "oraclinical",
    "company": "Ora Clinical",
    "portalUrl": "https://job-boards.greenhouse.io/ora?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "oracle",
    "company": "Oracle",
    "portalUrl": "https://eeho.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_45001/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "orafa",
    "company": "ORAFA S.A.",
    "portalUrl": "https://orafa.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "orangetalentgroup",
    "company": "ORANGE TALENT GROUP",
    "portalUrl": "https://orange-talent-group.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "ordermesh",
    "company": "OrderMesh",
    "portalUrl": "https://apply.workable.com/ordermesh/",
    "portalMode": "connector"
  },
  {
    "key": "organizacioncarvajal",
    "company": "Organización Carvajal",
    "portalUrl": "https://www.magneto365.com/co/empresas/organizaciones-carvajal/empleos",
    "portalMode": "connector"
  },
  {
    "key": "organizacioncorona",
    "company": "Organización Corona",
    "portalUrl": "https://www.magneto365.com/co/empresas/corona/empleos",
    "portalMode": "connector"
  },
  {
    "key": "organizacionterpel",
    "company": "Organización Terpel S.A.",
    "portalUrl": "https://trabajos.terpel.com/go/Todas-las-Vacantes/7839900/",
    "portalMode": "connector"
  },
  {
    "key": "orquestretailsmartplanning",
    "company": "Orquest - Retail Smart Planning",
    "portalUrl": "https://jobs.workable.com/company/tZ3YTpb5BJbbxvVXgqpAHq/jobs-at-orquest---retail-smart-planning",
    "portalMode": "connector"
  },
  {
    "key": "osctopsolutionsgroup",
    "company": "OSC Top Solutions Group",
    "portalUrl": "https://osctopsolutionsgroup.zohorecruit.com/jobs/careers",
    "portalMode": "unsupported"
  },
  {
    "key": "otdamericas",
    "company": "Otd Americas S.A.S",
    "portalUrl": "https://groupcos.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "outlettodoal50",
    "company": "Outlet todo al 50",
    "portalUrl": "https://www.magneto365.com/co/empresas/outlet-todo-al-50/empleos",
    "portalMode": "connector"
  },
  {
    "key": "outsmart",
    "company": "Outsmart",
    "portalUrl": "https://jobs.ashbyhq.com/outsmart",
    "portalMode": "connector"
  },
  {
    "key": "outsourcingadvantage",
    "company": "Outsourcing Advantage",
    "portalUrl": "https://jobs.workable.com/company/faYK4LofD9zVKGgrCK8SVw/jobs-at-outsourcing-advantage",
    "portalMode": "connector"
  },
  {
    "key": "outsourcing",
    "company": "Outsourcing S.A.S. BIC",
    "portalUrl": "https://jobs.airavirtual.com/outsourcing_sa",
    "portalMode": "unsupported"
  },
  {
    "key": "ownercom",
    "company": "Owner.com",
    "portalUrl": "https://jobs.ashbyhq.com/owner",
    "portalMode": "connector"
  },
  {
    "key": "oyster",
    "company": "Oyster",
    "portalUrl": "https://jobs.ashbyhq.com/oyster",
    "portalMode": "connector"
  },
  {
    "key": "packcom",
    "company": "Pack.com",
    "portalUrl": "https://jobs.workable.com/company/sueHKU8ApayZCd4tviyxSx/jobs-at-pack.com",
    "portalMode": "connector"
  },
  {
    "key": "padtec",
    "company": "Padtec",
    "portalUrl": "https://padtec.gupy.io/",
    "portalMode": "link_only"
  },
  {
    "key": "pagosautomaticosdecolombia",
    "company": "Pagos Automaticos De Colombia",
    "portalUrl": "https://gopass.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "paired",
    "company": "Paired",
    "portalUrl": "https://jobs.workable.com/company/hHECN9Czz3ESR6npitHku6/jobs-at-paired",
    "portalMode": "connector"
  },
  {
    "key": "paloit",
    "company": "PALO IT",
    "portalUrl": "https://jobs.ashbyhq.com/palo-it",
    "portalMode": "connector"
  },
  {
    "key": "pamacoltechnologies",
    "company": "PAMACOL TECHNOLOGIES S.A.S.",
    "portalUrl": "https://pamacoltechnologies.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "pandvil",
    "company": "Pandvil",
    "portalUrl": "https://job-boards.greenhouse.io/pandvil?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "papayaglobal",
    "company": "Papaya Global",
    "portalUrl": "https://www.papayaglobal.com/careers/",
    "portalMode": "unsupported"
  },
  {
    "key": "parexresources",
    "company": "Parex Resources",
    "portalUrl": "https://parexresources.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "parexel",
    "company": "Parexel",
    "portalUrl": "https://wd1.myworkdaysite.com/recruiting/parexel/Parexel_External_Careers?q=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "pariveda",
    "company": "Pariveda",
    "portalUrl": "https://jobs.ashbyhq.com/pariveda",
    "portalMode": "connector"
  },
  {
    "key": "partequipos",
    "company": "PARTEQUIPOS S.A.",
    "portalUrl": "https://partequipos.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "particle41",
    "company": "Particle41",
    "portalUrl": "https://job-boards.greenhouse.io/particle41llc?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "partneronesoftware",
    "company": "Partner One Software Inc",
    "portalUrl": "https://jobs.workable.com/company/kpbtU7ScBgegwj4qxTJaVa/jobs-at-partner-one-software-inc",
    "portalMode": "connector"
  },
  {
    "key": "partyhat",
    "company": "Partyhat",
    "portalUrl": "https://jobs.ashbyhq.com/partyhat",
    "portalMode": "connector"
  },
  {
    "key": "pasito",
    "company": "Pasito",
    "portalUrl": "https://jobs.ashbyhq.com/pasito",
    "portalMode": "connector"
  },
  {
    "key": "payjoy",
    "company": "PayJoy",
    "portalUrl": "https://jobs.lever.co/payjoy",
    "portalMode": "connector"
  },
  {
    "key": "paymentology",
    "company": "Paymentology",
    "portalUrl": "https://jobs.ashbyhq.com/paymentology",
    "portalMode": "connector"
  },
  {
    "key": "peaksupport",
    "company": "Peak Support LLC",
    "portalUrl": "https://recruiting.paylocity.com/recruiting/jobs/All/67c76e24-da8b-4733-a8b3-9c1fe859c5b9/Peak-Support-LLC",
    "portalMode": "unsupported"
  },
  {
    "key": "pearl",
    "company": "Pearl",
    "portalUrl": "https://jobs.workable.com/company/4KLMuj5WGNaACAyqrWkc8d/jobs-at-pearl",
    "portalMode": "connector"
  },
  {
    "key": "pearster",
    "company": "Pearster",
    "portalUrl": "https://pearster-1746721541.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "pebl",
    "company": "Pebl",
    "portalUrl": "https://jobs.ashbyhq.com/pebl",
    "portalMode": "connector"
  },
  {
    "key": "pencil",
    "company": "Pencil",
    "portalUrl": "https://jobs.ashbyhq.com/pencil",
    "portalMode": "connector"
  },
  {
    "key": "penticehealthcare",
    "company": "Pentice Health Care",
    "portalUrl": "https://jobs.ashbyhq.com/pentice",
    "portalMode": "connector"
  },
  {
    "key": "pepsico",
    "company": "PepsiCo",
    "portalUrl": "https://www.pepsicojobs.com/main/jobs?country=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "perle",
    "company": "Perle",
    "portalUrl": "https://ats.rippling.com/perle/jobs",
    "portalMode": "connector"
  },
  {
    "key": "perninethenorthfacekappa",
    "company": "Pernine (The North Face / Kappa)",
    "portalUrl": "https://pernine.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "personalsuministro",
    "company": "Personal Suministro Sas",
    "portalUrl": "https://portaltemporal.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "personalsoft",
    "company": "PersonalSoft",
    "portalUrl": "https://jobs.smartrecruiters.com/personalsoft?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "petrabrands",
    "company": "Petra Brands",
    "portalUrl": "https://jobs.workable.com/company/9sS4wRjWpXLt9Rq2oqZEwf/jobs-at-petra-brands",
    "portalMode": "connector"
  },
  {
    "key": "petragroup",
    "company": "Petra Group",
    "portalUrl": "https://petra-group.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "pfizer",
    "company": "Pfizer",
    "portalUrl": "https://pfizer.wd1.myworkdayjobs.com/PfizerCareers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "phari",
    "company": "Phari S.A.S",
    "portalUrl": "https://filiales-vigia.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "phdata",
    "company": "phData",
    "portalUrl": "https://job-boards.greenhouse.io/phdata?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "phoenixtowerinternationalpti",
    "company": "Phoenix Tower International (PTI)",
    "portalUrl": "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=23110d4b-3422-4212-96c5-b8fe3949b717&ccId=19000101_000001",
    "portalMode": "unsupported"
  },
  {
    "key": "pieinsurance",
    "company": "Pie Insurance",
    "portalUrl": "https://job-boards.greenhouse.io/pieinsuranceinternationalcontracts?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "pipecaregroup",
    "company": "Pipecare Group",
    "portalUrl": "https://pipecaregroup.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "pitchblack",
    "company": "Pitch Black",
    "portalUrl": "https://jobs.smartrecruiters.com/pitchblackcreative?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "pizzaamericana",
    "company": "Pizza Americana S.A.S",
    "portalUrl": "https://pizzaamericana.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "placerai",
    "company": "Placer.ai",
    "portalUrl": "https://job-boards.greenhouse.io/placerlabs?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "planinternational",
    "company": "Plan International",
    "portalUrl": "https://jobs.plan-international.org/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "planitroi",
    "company": "PlanITROI",
    "portalUrl": "https://job-boards.greenhouse.io/planitroillc?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "plasticaucho",
    "company": "Plasticaucho Colombia",
    "portalUrl": "https://plasticaucho.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "platzi",
    "company": "Platzi",
    "portalUrl": "https://apply.workable.com/platzi/",
    "portalMode": "connector"
  },
  {
    "key": "playbypoint",
    "company": "Playbypoint",
    "portalUrl": "https://playbypoint.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "plusenergy",
    "company": "Plus Energy S.A.S.",
    "portalUrl": "https://plus.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "politecnicograncolombiano",
    "company": "Politécnico Grancolombiano",
    "portalUrl": "https://www.magneto365.com/co/empresas/politecnico-grancolombiano/empleos",
    "portalMode": "connector"
  },
  {
    "key": "polloselbucanero",
    "company": "POLLOS EL BUCANERO S.A.",
    "portalUrl": "https://careers.cargill.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "polyagro",
    "company": "Polyagro",
    "portalUrl": "https://poly-agro.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "polygonlabs",
    "company": "Polygon Labs",
    "portalUrl": "https://jobs.ashbyhq.com/polygon-labs",
    "portalMode": "connector"
  },
  {
    "key": "pondcompany",
    "company": "Pond & Company",
    "portalUrl": "https://jobs.dayforcehcm.com/en-US/pondco/CANDIDATEPORTAL",
    "portalMode": "unsupported"
  },
  {
    "key": "pontificiauniversidadjaverianacali",
    "company": "Pontificia Universidad Javeriana (Cali)",
    "portalUrl": "https://idtalento.net/ofertas-de-trabajo-en/javerianacali",
    "portalMode": "unsupported"
  },
  {
    "key": "postscript",
    "company": "Postscript",
    "portalUrl": "https://job-boards.greenhouse.io/postscript?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "powerdigital",
    "company": "Power Digital",
    "portalUrl": "https://job-boards.greenhouse.io/powerdigitalmarketing?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ppg",
    "company": "PPG",
    "portalUrl": "https://careers.ppg.com/us/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "pracodidacol",
    "company": "PRACO DIDACOL S.A.S.",
    "portalUrl": "https://careers.inchcape.com/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "pragmatike",
    "company": "Pragmatike",
    "portalUrl": "https://jobs.ashbyhq.com/pragmatike",
    "portalMode": "connector"
  },
  {
    "key": "prebel",
    "company": "Prebel",
    "portalUrl": "https://www.magneto365.com/co/empresas/prebel/empleos",
    "portalMode": "connector"
  },
  {
    "key": "precisionformedicine",
    "company": "Precision for Medicine",
    "portalUrl": "https://job-boards.greenhouse.io/pfm?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "precisionmedicinegroup",
    "company": "Precision Medicine Group",
    "portalUrl": "https://job-boards.greenhouse.io/precisionmedicinegroup?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "pricelabs",
    "company": "PriceLabs",
    "portalUrl": "https://jobs.workable.com/company/1kK2WRMtDjeCSG59BKEaSi/jobs-at-pricelabs",
    "portalMode": "connector"
  },
  {
    "key": "pricesmart",
    "company": "PriceSmart Colombia",
    "portalUrl": "https://pricesmart.wd503.myworkdayjobs.com/PriceSmart?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "primadera",
    "company": "Primadera",
    "portalUrl": "https://soy1m.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "primerefrigeracion",
    "company": "Prime Refrigeracion SAS",
    "portalUrl": "https://primerefrigeracion.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "primeworks",
    "company": "Prime Works LLC",
    "portalUrl": "https://primeworks.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "proctergamble",
    "company": "Procter & Gamble",
    "portalUrl": "https://pg.wd5.myworkdayjobs.com/1000",
    "portalMode": "connector"
  },
  {
    "key": "proctergamblepg",
    "company": "Procter & Gamble (P&G)",
    "portalUrl": "https://pg.wd5.myworkdayjobs.com/1000?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "prolific",
    "company": "Prolific",
    "portalUrl": "https://job-boards.greenhouse.io/prolificacademicltd?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "properai",
    "company": "Proper AI",
    "portalUrl": "https://jobs.lever.co/proper",
    "portalMode": "connector"
  },
  {
    "key": "propertyse",
    "company": "Propertyse",
    "portalUrl": "https://apply.workable.com/propertyse/",
    "portalMode": "connector"
  },
  {
    "key": "proquident",
    "company": "PROQUIDENT S.A.S",
    "portalUrl": "https://www.magneto365.com/co/empresas/proquident/empleos",
    "portalMode": "connector"
  },
  {
    "key": "prosci",
    "company": "Prosci",
    "portalUrl": "https://apply.workable.com/prosci/",
    "portalMode": "connector"
  },
  {
    "key": "proteianasdeloriente",
    "company": "Proteíanas Del Oriente SAS",
    "portalUrl": "https://clusteragroindustrial.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "provana",
    "company": "Provana",
    "portalUrl": "https://apply.workable.com/provana/",
    "portalMode": "connector"
  },
  {
    "key": "proyectoe",
    "company": "PROYECTO E S.A.S.",
    "portalUrl": "https://proyectoe.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "psicroag",
    "company": "PSI CRO AG",
    "portalUrl": "https://jobs.smartrecruiters.com/psicro?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "pubitygroup",
    "company": "Pubity Group Ltd",
    "portalUrl": "https://pubitygroupltd.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "pulsoproyectos",
    "company": "Pulso Proyectos",
    "portalUrl": "https://sereshumanosrealizados.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "puulsemarketing",
    "company": "Puulse Marketing",
    "portalUrl": "https://apply.workable.com/puulse-marketing/",
    "portalMode": "connector"
  },
  {
    "key": "pwc",
    "company": "PwC",
    "portalUrl": "https://pwc.wd3.myworkdayjobs.com/Global_Experienced_Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "qstars",
    "company": "Q Stars",
    "portalUrl": "https://qstars.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "qdrant",
    "company": "Qdrant",
    "portalUrl": "https://jobs.ashbyhq.com/qdrant.tech",
    "portalMode": "connector"
  },
  {
    "key": "qentaztrazo",
    "company": "Qentaz (Trazo)",
    "portalUrl": "https://qentaz.freshteam.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "qima",
    "company": "QIMA",
    "portalUrl": "https://jobs.smartrecruiters.com/QIMA?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "quadcode",
    "company": "Quadcode",
    "portalUrl": "https://jobs.eu.lever.co/quadcode",
    "portalMode": "connector"
  },
  {
    "key": "quala",
    "company": "Quala",
    "portalUrl": "https://qualacompany.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "quan",
    "company": "Quan",
    "portalUrl": "https://quan.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "quantumfiberservices",
    "company": "Quantum Fiber Services",
    "portalUrl": "https://quantumfbihr.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "quickteam",
    "company": "QuickTeam",
    "portalUrl": "https://jobs.workable.com/company/7pr6Yg2ZXX5X2ESM7ZUYgq/jobs-at-quickteam",
    "portalMode": "connector"
  },
  {
    "key": "quipux",
    "company": "Quipux",
    "portalUrl": "https://linq.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "qventus",
    "company": "Qventus",
    "portalUrl": "https://job-boards.greenhouse.io/qventus?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "r5",
    "company": "R5",
    "portalUrl": "https://talentor5.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "rab2b",
    "company": "RAB2B",
    "portalUrl": "https://ats.rippling.com/rab2b/jobs",
    "portalMode": "connector"
  },
  {
    "key": "radissoncartagena",
    "company": "Radisson Cartagena",
    "portalUrl": "https://radissoncartagena.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "rainforestalliance",
    "company": "Rainforest Alliance",
    "portalUrl": "https://recruiting.ultipro.com/RAI1015FORES/JobBoard/7a1c3d86-f0fa-4e0e-a501-dcfedd4f7d8c",
    "portalMode": "unsupported"
  },
  {
    "key": "rambpo",
    "company": "RAM BPO",
    "portalUrl": "https://rambpo.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "rambal",
    "company": "Rambal SAS BIC",
    "portalUrl": "https://www.magneto365.com/co/trabajos/empleo-en-rambal",
    "portalMode": "unsupported"
  },
  {
    "key": "ramedicas",
    "company": "RAMEDICAS S.A.S.",
    "portalUrl": "https://ramedicas.com/trabaja-con-nosotros/",
    "portalMode": "unsupported"
  },
  {
    "key": "rappi",
    "company": "Rappi",
    "portalUrl": "https://rappi.wd12.myworkdayjobs.com/Rappi_jobs?locations=35c273db87bf100033a5103c577a0000",
    "portalMode": "connector"
  },
  {
    "key": "rapyd",
    "company": "Rapyd",
    "portalUrl": "https://www.comeet.com/jobs/rapyd/73.00E",
    "portalMode": "unsupported"
  },
  {
    "key": "ratehawk",
    "company": "RateHawk",
    "portalUrl": "https://jobs.workable.com/company/3WZLZ4Z9qyfCuY3Q5ctoYd/jobs-at-ratehawk",
    "portalMode": "connector"
  },
  {
    "key": "ravago",
    "company": "Ravago",
    "portalUrl": "https://jobs.dayforcehcm.com/ravagoamericas/candidateportal/jobs/13878",
    "portalMode": "unsupported"
  },
  {
    "key": "rawfury",
    "company": "Raw Fury",
    "portalUrl": "https://jobs.rawfury.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "rdamobility",
    "company": "RDA Mobility",
    "portalUrl": "https://rdamobility.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "realadvisor",
    "company": "RealAdvisor S.A.",
    "portalUrl": "https://jobs.workable.com/company/2c67baj8rg37kLkg6Y8Kwv/jobs-at-realadvisor-s.a.",
    "portalMode": "connector"
  },
  {
    "key": "reckitt",
    "company": "Reckitt",
    "portalUrl": "https://careers.reckitt.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "recurly",
    "company": "Recurly",
    "portalUrl": "https://jobs.workable.com/company/n78jCDhQgzv2Wbpsw9xZut/jobs-at-recurly",
    "portalMode": "connector"
  },
  {
    "key": "redbull",
    "company": "Red Bull",
    "portalUrl": "https://jobs.smartrecruiters.com/redbull?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "redbee",
    "company": "redbee",
    "portalUrl": "https://jobs.lever.co/redbee",
    "portalMode": "connector"
  },
  {
    "key": "redcolholding",
    "company": "Redcol Holding",
    "portalUrl": "https://jobs.airavirtual.com/redcol_holding",
    "portalMode": "unsupported"
  },
  {
    "key": "redhat",
    "company": "RedHat",
    "portalUrl": "https://redhat.wd5.myworkdayjobs.com/jobs?q=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "rehire",
    "company": "Rehire",
    "portalUrl": "https://jobs.ashbyhq.com/rehire",
    "portalMode": "connector"
  },
  {
    "key": "reklutikrugernearshore",
    "company": "Rekluti (Kruger NearShore)",
    "portalUrl": "https://easyapplyrekluti.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "remofirst",
    "company": "RemoFirst",
    "portalUrl": "https://apply.workable.com/remofirst/",
    "portalMode": "connector"
  },
  {
    "key": "remotetalentlatam",
    "company": "Remote Talent LATAM",
    "portalUrl": "https://apply.workable.com/remote-talent-latam/",
    "portalMode": "connector"
  },
  {
    "key": "rentek",
    "company": "RENTEK S.A.S.",
    "portalUrl": "https://rentek.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "renting",
    "company": "RENTING COLOMBIA S.A.S.",
    "portalUrl": "https://trabajaconnosotros.rentingcolombia.com/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "rentingcarzholdings",
    "company": "RentingCarz Holdings",
    "portalUrl": "https://rentingcarz.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "resolvglobal",
    "company": "Resolv.Global",
    "portalUrl": "https://www.comeet.com/jobs/resolvglobal/BA.006",
    "portalMode": "unsupported"
  },
  {
    "key": "revstar",
    "company": "RevStar",
    "portalUrl": "https://jobs.workable.com/company/oCzdCMk81WprR1TFLoVHwQ/jobs-at-revstar",
    "portalMode": "connector"
  },
  {
    "key": "rhondos",
    "company": "RHONDOS Inc",
    "portalUrl": "https://jobs.workable.com/company/g8FJj8hu5htx1s44EsbGZE/jobs-at-rhondos-inc",
    "portalMode": "connector"
  },
  {
    "key": "rifle",
    "company": "RIFLE",
    "portalUrl": "https://www.magneto365.com/co/empresas/rifle/empleos",
    "portalMode": "connector"
  },
  {
    "key": "righthookdigital",
    "company": "Right Hook Digital",
    "portalUrl": "https://jobs.workable.com/company/3rkUborGDQNu7bKxSDMVsT/jobs-at-right-hook-digital",
    "portalMode": "connector"
  },
  {
    "key": "riopailacastilla",
    "company": "RIOPAILA CASTILLA S.A.",
    "portalUrl": "https://riopailacastilla.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "riveron",
    "company": "Riveron",
    "portalUrl": "https://jobs.ashbyhq.com/riveron",
    "portalMode": "connector"
  },
  {
    "key": "robotpack",
    "company": "Robotpack SAS",
    "portalUrl": "https://robotpack.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "robotsandpencils",
    "company": "Robots and Pencils",
    "portalUrl": "https://job-boards.greenhouse.io/robotsandpencils?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "roche",
    "company": "Roche",
    "portalUrl": "https://careers.roche.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "rockstar",
    "company": "Rockstar",
    "portalUrl": "https://jobs.workable.com/company/jbRYg9atacEJ6mcBX4diTZ/jobs-at-rockstar",
    "portalMode": "connector"
  },
  {
    "key": "rockwellautomation",
    "company": "Rockwell Automation",
    "portalUrl": "https://rockwellautomation.wd1.myworkdayjobs.com/External_Rockwell_Automation?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "rolostudios",
    "company": "RoloStudios",
    "portalUrl": "https://jobs.smartrecruiters.com/rolostudios?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "rushstreetinteractive",
    "company": "Rush Street Interactive",
    "portalUrl": "https://job-boards.greenhouse.io/rushstreetinteractive?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "rws",
    "company": "RWS",
    "portalUrl": "https://careers-rws.icims.com/jobs/search?ss=1&searchKeyword=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "spglobal",
    "company": "S&P Global",
    "portalUrl": "https://spgi.wd5.myworkdayjobs.com/SPGI_Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "sabbagradiologos",
    "company": "Sabbag Radiólogos",
    "portalUrl": "https://conecta.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "sacyr",
    "company": "Sacyr Colombia",
    "portalUrl": "https://sacyr.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "salesforce",
    "company": "Salesforce",
    "portalUrl": "https://salesforce.wd12.myworkdayjobs.com/External_Career_Site?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "saltboxmgmt",
    "company": "Saltbox Mgmt",
    "portalUrl": "https://saltbox-mgmt.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "samsonite",
    "company": "Samsonite",
    "portalUrl": "https://ekkf.fa.em2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "samy",
    "company": "SAMY",
    "portalUrl": "https://samy1.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "sanrafaelclinicanaturistaips",
    "company": "San Rafael Clínica Naturista Ips S.a.s.",
    "portalUrl": "https://sanrafaelclinicanaturista.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "sanacommerce",
    "company": "Sana Commerce",
    "portalUrl": "https://jobs.smartrecruiters.com/SanaCommerce?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "sanofi",
    "company": "Sanofi",
    "portalUrl": "https://jobs.sanofi.com/en/colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "santareyes",
    "company": "Santa Reyes",
    "portalUrl": "https://cscgh.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "sap",
    "company": "SAP",
    "portalUrl": "https://careers.sap.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "satrack",
    "company": "SATRACK S.A.S.",
    "portalUrl": "https://satrack.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "savanta",
    "company": "Savanta",
    "portalUrl": "https://savanta.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "savvywealth",
    "company": "Savvy Wealth",
    "portalUrl": "https://jobs.ashbyhq.com/savvy",
    "portalMode": "connector"
  },
  {
    "key": "scalevirtually",
    "company": "Scale Virtually",
    "portalUrl": "https://jobs.workable.com/company/vAXSRfFfVEyFgvquRh6Y66/jobs-at-scale-virtually",
    "portalMode": "connector"
  },
  {
    "key": "scaleops",
    "company": "ScaleOps",
    "portalUrl": "https://www.comeet.com/jobs/scaleops/99.003",
    "portalMode": "unsupported"
  },
  {
    "key": "scalesource",
    "company": "Scalesource",
    "portalUrl": "https://jobs.workable.com/company/9h39SGih7sz4TKPssnhk9J/jobs-at-scalesource",
    "portalMode": "connector"
  },
  {
    "key": "scania",
    "company": "Scania",
    "portalUrl": "https://jobs.scania.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "scotiabank",
    "company": "Scotiabank",
    "portalUrl": "https://jobs.scotiabank.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "sdsolutions",
    "company": "SD Solutions",
    "portalUrl": "https://sd-solutions.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "search4",
    "company": "Search4",
    "portalUrl": "https://search4.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "searchapi",
    "company": "SearchApi",
    "portalUrl": "https://jobs.ashbyhq.com/searchapi",
    "portalMode": "connector"
  },
  {
    "key": "secureiqservices",
    "company": "Secure IQ Services",
    "portalUrl": "https://jobs.workable.com/company/nwKhZ8iMaR5mFQT6t6Fytk/jobs-at-secure-iq-services",
    "portalMode": "connector"
  },
  {
    "key": "securityscorecard",
    "company": "SecurityScorecard",
    "portalUrl": "https://job-boards.greenhouse.io/securityscorecard?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "seguridadcentral",
    "company": "Seguridad Central Limitada.",
    "portalUrl": "https://seguridadcentral.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "seguridadsuperior",
    "company": "Seguridad Superior LTDA",
    "portalUrl": "https://www.magneto365.com/co/empresas/seguridad-superior/empleos",
    "portalMode": "connector"
  },
  {
    "key": "segurosbolivar",
    "company": "Seguros Bolívar",
    "portalUrl": "https://www.magneto365.com/co/empresas/seguros-bolivar-y-servicios-bolivar/empleos",
    "portalMode": "connector"
  },
  {
    "key": "segurosdelestado",
    "company": "Seguros del Estado",
    "portalUrl": "https://talentoestado.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "segurosmundial",
    "company": "Seguros Mundial",
    "portalUrl": "https://segurosmundial.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "segurossura",
    "company": "Seguros SURA",
    "portalUrl": "https://www.magneto365.com/co/empresas/seguros-sura/empleos",
    "portalMode": "connector"
  },
  {
    "key": "selectionbook",
    "company": "Selection Book",
    "portalUrl": "https://selectionbook.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "sellfire",
    "company": "Sellfire",
    "portalUrl": "https://jobs.ashbyhq.com/sellfire",
    "portalMode": "connector"
  },
  {
    "key": "sempertexbarranquilla",
    "company": "Sempertex (Barranquilla)",
    "portalUrl": "https://trabajaconnosotros.sempertex.com/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "servier",
    "company": "Servier",
    "portalUrl": "https://jobs.servier.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "setasdoradas",
    "company": "Setas Doradas S.A.S.",
    "portalUrl": "https://jobs.airavirtual.com/setas_doradas",
    "portalMode": "unsupported"
  },
  {
    "key": "seti",
    "company": "Seti",
    "portalUrl": "https://talentoprimeseti.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "sevenelephants",
    "company": "Seven Elephants",
    "portalUrl": "https://jobs.airavirtual.com/sevenelephants",
    "portalMode": "unsupported"
  },
  {
    "key": "sezzle",
    "company": "Sezzle",
    "portalUrl": "https://job-boards.greenhouse.io/sezzle?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "sgs",
    "company": "SGS",
    "portalUrl": "https://jobs.smartrecruiters.com/SGS?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "shadowlightstudios",
    "company": "Shadow Light Studios",
    "portalUrl": "https://jobs.workable.com/company/cUzbPbYVJoGdZRxZJYo1Mv/jobs-at-shadow-light-studios",
    "portalMode": "connector"
  },
  {
    "key": "shamelessfoods",
    "company": "Shameless Foods",
    "portalUrl": "https://apply.workable.com/shameless-foods/",
    "portalMode": "connector"
  },
  {
    "key": "shift4",
    "company": "Shift4",
    "portalUrl": "https://shift4payments.wd108.myworkdayjobs.com/shift4_external_careersite?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "sicmarcatering",
    "company": "Sicmar Catering",
    "portalUrl": "https://sicmarcateringth.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "side",
    "company": "Side",
    "portalUrl": "https://jobs.workable.com/company/ryEW8icxs3mdwJYB31Ab5U/jobs-at-side",
    "portalMode": "connector"
  },
  {
    "key": "sidekick",
    "company": "Sidekick",
    "portalUrl": "https://jobs.workable.com/company/vDyQiXD76wmYB34xGGhTZc/jobs-at-sidekick",
    "portalMode": "connector"
  },
  {
    "key": "sidoc",
    "company": "Sidoc",
    "portalUrl": "https://sidoc.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "siemens",
    "company": "Siemens",
    "portalUrl": "https://jobs.siemens.com/en_US/externaljobs/SearchJobs/Colombia",
    "portalMode": "connector"
  },
  {
    "key": "siemenshealthineers",
    "company": "Siemens Healthineers",
    "portalUrl": "https://careers.siemens-healthineers.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "siigroup",
    "company": "SII Group Colombia",
    "portalUrl": "https://siigroupcolombia.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "sika",
    "company": "Sika",
    "portalUrl": "https://jobs.smartrecruiters.com/SikaAG?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "sikuaso",
    "company": "Sikuaso",
    "portalUrl": "https://sikuasoipsi.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "simetrik",
    "company": "Simetrik",
    "portalUrl": "https://jobs.ashbyhq.com/simetrik",
    "portalMode": "connector"
  },
  {
    "key": "sinergia",
    "company": "Sinergia",
    "portalUrl": "https://jobs.smartrecruiters.com/sinergiach?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "singular",
    "company": "Singular",
    "portalUrl": "https://jobs.ashbyhq.com/singular",
    "portalMode": "connector"
  },
  {
    "key": "sipor",
    "company": "Sipor SAS",
    "portalUrl": "https://sipor.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "skydropx",
    "company": "Skydropx",
    "portalUrl": "https://jobs.ashbyhq.com/skydropx",
    "portalMode": "connector"
  },
  {
    "key": "skyflow",
    "company": "Skyflow",
    "portalUrl": "https://jobs.ashbyhq.com/skyflow/embed",
    "portalMode": "connector"
  },
  {
    "key": "slalomconsulting",
    "company": "Slalom Consulting",
    "portalUrl": "https://jobs.slalom.com/en_US/careersmarketplace/SearchJobs/Colombia",
    "portalMode": "connector"
  },
  {
    "key": "slbschlumberger",
    "company": "SLB (Schlumberger)",
    "portalUrl": "https://apply.slb.com/careers?start=0&location=Colombia&pid=563499715511576&sort_by=distance&filter_include_remote=1&filter_include_relocation=0",
    "portalMode": "connector"
  },
  {
    "key": "smartapartmentdata",
    "company": "Smart Apartment Data",
    "portalUrl": "https://jobs.workable.com/company/h7kwj7a7A6xnjpVG4Mq9WZ/jobs-at-smart-apartment-data",
    "portalMode": "connector"
  },
  {
    "key": "smarterhomeai",
    "company": "SmarterHome.ai",
    "portalUrl": "https://jobs.workable.com/company/b5RPvRShT9vrmF4ZQo1geo/jobs-at-smarterhome.ai",
    "portalMode": "connector"
  },
  {
    "key": "smashcr",
    "company": "Smash CR",
    "portalUrl": "https://smashcr.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "smf360",
    "company": "SMF360",
    "portalUrl": "https://smf360.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "smiletrain",
    "company": "Smile Train",
    "portalUrl": "https://ats.rippling.com/smiletrain/jobs",
    "portalMode": "connector"
  },
  {
    "key": "snapdentallabs",
    "company": "Snap Dental Labs",
    "portalUrl": "https://jobs.workable.com/company/15N3PN1vgxFxWyCkFYeQFj/jobs-at-snap-dental-labs",
    "portalMode": "connector"
  },
  {
    "key": "snappr",
    "company": "Snappr",
    "portalUrl": "https://jobs.lever.co/snappr",
    "portalMode": "connector"
  },
  {
    "key": "snappycx",
    "company": "SnappyCX",
    "portalUrl": "https://snappycx.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "snapscale",
    "company": "Snapscale",
    "portalUrl": "https://www.comeet.com/jobs/snapscale/C9.006",
    "portalMode": "unsupported"
  },
  {
    "key": "snipebridge",
    "company": "SNIPEBRIDGE",
    "portalUrl": "https://jobs.workable.com/company/sjtB4gHiEVVNT1MQjQFgvD/jobs-at-snipebridge",
    "portalMode": "connector"
  },
  {
    "key": "snowflake",
    "company": "Snowflake",
    "portalUrl": "https://jobs.ashbyhq.com/snowflake",
    "portalMode": "connector"
  },
  {
    "key": "sociedadconcesionariaoperadoraaeroportuariainternacional",
    "company": "SOCIEDAD CONCESIONARIA OPERADORA AEROPORTUARIA INTERNACIONAL S.A.",
    "portalUrl": "https://opain.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "socoda",
    "company": "SOCODA",
    "portalUrl": "https://www.magneto365.com/co/empresas/socoda/empleos",
    "portalMode": "connector"
  },
  {
    "key": "sodimac",
    "company": "SODIMAC COLOMBIA S.A.",
    "portalUrl": "https://www.magneto365.com/co/empresas/homecenter/empleos",
    "portalMode": "connector"
  },
  {
    "key": "softgic",
    "company": "Softgic",
    "portalUrl": "https://softwareestrategico.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "softserve",
    "company": "SoftServe",
    "portalUrl": "https://career.softserveinc.com/en-us/vacancies/country-colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "softtek",
    "company": "Softtek",
    "portalUrl": "https://softtek.eightfold.ai/careers?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "softys",
    "company": "Softys",
    "portalUrl": "https://softys.wd108.myworkdayjobs.com/ext?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "solati",
    "company": "Solati SAS",
    "portalUrl": "https://solati.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "solenis",
    "company": "Solenis",
    "portalUrl": "https://solenis.wd1.myworkdayjobs.com/Solenis?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "soletanchebachy",
    "company": "Soletanche Bachy Colombia",
    "portalUrl": "https://soletanchebachycolombia.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "solinftec",
    "company": "Solinftec Colombia",
    "portalUrl": "https://solinfteccol.gupy.io/",
    "portalMode": "link_only"
  },
  {
    "key": "soliplast",
    "company": "Soliplast S.A",
    "portalUrl": "https://soliplast.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "solla",
    "company": "SOLLA S.A.",
    "portalUrl": "https://www.magneto365.com/co/empresas/solla/empleos",
    "portalMode": "connector"
  },
  {
    "key": "solucionesfourgen",
    "company": "SOLUCIONES FOURGEN S.A.S",
    "portalUrl": "https://www.magneto365.com/co/empresas/fourgen/empleos",
    "portalMode": "connector"
  },
  {
    "key": "soluter",
    "company": "Soluter",
    "portalUrl": "https://solucionestercerizadas.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "solvd",
    "company": "Solvd",
    "portalUrl": "https://jobs.ashbyhq.com/Solvd",
    "portalMode": "connector"
  },
  {
    "key": "solvoglobal",
    "company": "Solvo Global",
    "portalUrl": "https://jobs.smartrecruiters.com/solvoglobal?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "somosinternet",
    "company": "Somos Internet",
    "portalUrl": "https://www.magneto365.com/co/empresas/somos-internet/empleos",
    "portalMode": "connector"
  },
  {
    "key": "sony",
    "company": "Sony",
    "portalUrl": "https://sonyglobal.wd1.myworkdayjobs.com/SonyGlobalCareers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "sonypictures",
    "company": "Sony Pictures",
    "portalUrl": "https://www.sonypicturesjobs.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "sophos",
    "company": "Sophos",
    "portalUrl": "https://jobs.ashbyhq.com/sophos",
    "portalMode": "connector"
  },
  {
    "key": "sourcemeridian",
    "company": "Source Meridian",
    "portalUrl": "https://jobs.smartrecruiters.com/SourceMeridian?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "spaceinch",
    "company": "Space Inch",
    "portalUrl": "https://jobs.workable.com/company/tQczPCsNST6bQ1SDAG1xrD/jobs-at-space-inch",
    "portalMode": "connector"
  },
  {
    "key": "specright",
    "company": "Specright",
    "portalUrl": "https://jobs.ashbyhq.com/specright",
    "portalMode": "connector"
  },
  {
    "key": "sportygroup",
    "company": "Sporty Group",
    "portalUrl": "https://job-boards.eu.greenhouse.io/sportygroup",
    "portalMode": "connector"
  },
  {
    "key": "spotlightmedia",
    "company": "Spotlight Media",
    "portalUrl": "https://jobs.ashbyhq.com/spotlight",
    "portalMode": "connector"
  },
  {
    "key": "spreetail",
    "company": "Spreetail",
    "portalUrl": "https://jobs.lever.co/spreetail",
    "portalMode": "connector"
  },
  {
    "key": "sqdm",
    "company": "SQDM",
    "portalUrl": "https://sqdm.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "stackbuilders",
    "company": "Stack Builders",
    "portalUrl": "https://apply.workable.com/stackbuilders/",
    "portalMode": "connector"
  },
  {
    "key": "staffright",
    "company": "StaffRight",
    "portalUrl": "https://jobs.workable.com/company/imgDiQ8aq5KiBwfxiHX3b9/jobs-at-staffright",
    "portalMode": "connector"
  },
  {
    "key": "stanleyblackdecker",
    "company": "Stanley Black & Decker",
    "portalUrl": "https://sbdinc.wd1.myworkdayjobs.com/Stanley_Black_Decker_Career_Site?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "stay",
    "company": "STAY SAS",
    "portalUrl": "https://stay.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "stefanini",
    "company": "Stefanini",
    "portalUrl": "https://stefaninilatam.gupy.io/",
    "portalMode": "unsupported"
  },
  {
    "key": "stefaninigrouplatam",
    "company": "Stefanini Group (LATAM)",
    "portalUrl": "https://stefaninilatam.gupy.io/",
    "portalMode": "link_only"
  },
  {
    "key": "stemwave",
    "company": "StemWave",
    "portalUrl": "https://jobs.ashbyhq.com/stemwave",
    "portalMode": "connector"
  },
  {
    "key": "sterlington",
    "company": "Sterlington",
    "portalUrl": "https://job-boards.greenhouse.io/sterlingtonpllc?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "stfgroup",
    "company": "STF GROUP S.A.",
    "portalUrl": "https://www.magneto365.com/co/empresas/studio-f/empleos",
    "portalMode": "connector"
  },
  {
    "key": "stonex",
    "company": "StoneX",
    "portalUrl": "https://english-stonex.icims.com/jobs/search?ss=1&searchKeyword=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "strada",
    "company": "Strada",
    "portalUrl": "https://strada.wd12.myworkdayjobs.com/Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "strangersoccer",
    "company": "Stranger Soccer",
    "portalUrl": "https://jobs.workable.com/company/aFNec33kAVNqKrdyWp9d13/jobs-at-stranger-soccer",
    "portalMode": "connector"
  },
  {
    "key": "subocol",
    "company": "Subocol",
    "portalUrl": "https://nuestrotalentosubocol.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "summarprocesos",
    "company": "Summar Procesos",
    "portalUrl": "https://summar.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "sumsub",
    "company": "Sumsub",
    "portalUrl": "https://careers.sumsub.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "suncoenergy",
    "company": "Suncoenergy",
    "portalUrl": "https://powertalent.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "supabase",
    "company": "Supabase",
    "portalUrl": "https://jobs.ashbyhq.com/supabase",
    "portalMode": "connector"
  },
  {
    "key": "superspeciosa",
    "company": "Super Speciosa",
    "portalUrl": "https://apply.workable.com/super-speciosa/",
    "portalMode": "connector"
  },
  {
    "key": "superiorcontractingmaintenance",
    "company": "Superior Contracting & Maintenance",
    "portalUrl": "https://jobs.workable.com/company/rChnZmwZY8PoFxXjwvJvAo/jobs-at-superior-contracting-%26-maintenance",
    "portalMode": "connector"
  },
  {
    "key": "superricas",
    "company": "Superricas",
    "portalUrl": "https://superricas.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "superside",
    "company": "Superside",
    "portalUrl": "https://jobs.lever.co/superside",
    "portalMode": "connector"
  },
  {
    "key": "supportninja",
    "company": "SupportNinja",
    "portalUrl": "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=41a778b2-3a5e-42c7-9770-87f62458fb3e&ccId=9200871461467_2",
    "portalMode": "unsupported"
  },
  {
    "key": "supportyourapp",
    "company": "SupportYourApp",
    "portalUrl": "https://apply.workable.com/supportyourapp/",
    "portalMode": "connector"
  },
  {
    "key": "supra",
    "company": "Supra",
    "portalUrl": "https://supra.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "suprapak",
    "company": "SUPRAPAK S.A.S.",
    "portalUrl": "https://suprapak.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "sur",
    "company": "Sur",
    "portalUrl": "https://jobs.workable.com/company/wtvSCo4VzD9bx2HwcBCjYw/jobs-at-sur",
    "portalMode": "connector"
  },
  {
    "key": "sutherland",
    "company": "Sutherland",
    "portalUrl": "https://jobs.smartrecruiters.com/Sutherland?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "svitlasystems",
    "company": "Svitla Systems",
    "portalUrl": "https://svitla.com/career/",
    "portalMode": "unsupported"
  },
  {
    "key": "swapcard",
    "company": "Swapcard",
    "portalUrl": "https://jobs.lever.co/swapcard",
    "portalMode": "connector"
  },
  {
    "key": "sweatpantsagency",
    "company": "Sweat Pants Agency",
    "portalUrl": "https://apply.workable.com/sweat-pants-agency/",
    "portalMode": "connector"
  },
  {
    "key": "symphony",
    "company": "Symphony",
    "portalUrl": "https://jobs.eu.lever.co/symphony",
    "portalMode": "connector"
  },
  {
    "key": "syneoshealth",
    "company": "Syneos Health",
    "portalUrl": "https://syneoshealth.wd12.myworkdayjobs.com/Syneos_Health_External_Site?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "syngentagroup",
    "company": "Syngenta Group",
    "portalUrl": "https://jobs.smartrecruiters.com/SyngentaGroup?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "syteca",
    "company": "Syteca",
    "portalUrl": "https://syteca.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "tailor",
    "company": "Tailor",
    "portalUrl": "https://jobs.ashbyhq.com/tailor",
    "portalMode": "connector"
  },
  {
    "key": "takeda",
    "company": "Takeda",
    "portalUrl": "https://takeda.wd502.myworkdayjobs.com/External?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "talan",
    "company": "Talan",
    "portalUrl": "https://jobs.smartrecruiters.com/Talan?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "talenthubbyls",
    "company": "Talent Hub By LS",
    "portalUrl": "https://talenthub.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "talentmatch",
    "company": "Talent Match",
    "portalUrl": "https://t-match.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "talentsam",
    "company": "Talent Sam",
    "portalUrl": "https://talentsam.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "talent2winusa",
    "company": "Talent2Win USA",
    "portalUrl": "https://jobs.lever.co/talent-2-win",
    "portalMode": "connector"
  },
  {
    "key": "talentgrator",
    "company": "Talentgrator",
    "portalUrl": "https://jobs.smartrecruiters.com/talentgrator?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "talenti",
    "company": "TALENTI S.A.S",
    "portalUrl": "https://www.magneto365.com/co/empresas/talenti/empleos",
    "portalMode": "connector"
  },
  {
    "key": "talentocomercialziadora",
    "company": "Talento Comercialziadora S.A.",
    "portalUrl": "https://talento.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "talentop",
    "company": "Talentop",
    "portalUrl": "https://talentop.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "talentpop",
    "company": "TalentPop",
    "portalUrl": "https://jobs.ashbyhq.com/talentpop",
    "portalMode": "connector"
  },
  {
    "key": "talentuch",
    "company": "Talentuch",
    "portalUrl": "https://talentuch.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "talentusglobal",
    "company": "Talentus Global",
    "portalUrl": "https://jobs.lever.co/TalentusGlobal",
    "portalMode": "connector"
  },
  {
    "key": "talma",
    "company": "TALMA",
    "portalUrl": "https://talma.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "tandembridgetalent",
    "company": "Tandem Bridge Talent",
    "portalUrl": "https://tandem-bridge-talent.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "taskus",
    "company": "TaskUs",
    "portalUrl": "https://taskus.wd1.myworkdayjobs.com/Careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "tdsynnex",
    "company": "TD SYNNEX",
    "portalUrl": "https://synnex.wd5.myworkdayjobs.com/tdsynnexcareers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "teamtalent",
    "company": "Team Talent",
    "portalUrl": "https://teamtalent.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "teamtailor",
    "company": "Teamtailor",
    "portalUrl": "https://career.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "teamwork",
    "company": "TeamWork",
    "portalUrl": "https://jobs.smartrecruiters.com/TeamworkCorporate?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "techbizglobal",
    "company": "TechBiz Global",
    "portalUrl": "https://techbizglobal.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "technipenergies",
    "company": "Technip Energies",
    "portalUrl": "https://hcxg.fa.em2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "tecnologiainformaticatecinf",
    "company": "Tecnologia Informatica Tecinf SAS",
    "portalUrl": "https://tecinfsas.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "tektonlabs",
    "company": "Tekton Labs",
    "portalUrl": "https://tekton-labs.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "telefericoamonserrate",
    "company": "Teleferico A Monserrate S.A.",
    "portalUrl": "https://teleferico.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "telefonicamovistar",
    "company": "Telefónica (Movistar Colombia)",
    "portalUrl": "https://jobs.telefonica.com/search/?locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "telesat",
    "company": "Telesat",
    "portalUrl": "https://jobs.lever.co/telesat",
    "portalMode": "connector"
  },
  {
    "key": "televisaunivision",
    "company": "TelevisaUnivision",
    "portalUrl": "https://univision.wd1.myworkdayjobs.com/External?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "telnyx",
    "company": "Telnyx",
    "portalUrl": "https://job-boards.greenhouse.io/telnyx54?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "telogilogistics",
    "company": "Telogi Logistics",
    "portalUrl": "https://teclogi.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "teltonika",
    "company": "Teltonika",
    "portalUrl": "https://apply.workable.com/teltonika/",
    "portalMode": "connector"
  },
  {
    "key": "tengroup",
    "company": "Ten Group",
    "portalUrl": "https://jobs.workable.com/company/1yKFBpvEggwFGoYUsd3qG4/jobs-at-ten-group",
    "portalMode": "connector"
  },
  {
    "key": "tentenstech",
    "company": "TENTENS Tech",
    "portalUrl": "https://jobs.ashbyhq.com/tentens-tech",
    "portalMode": "connector"
  },
  {
    "key": "teravisiontech",
    "company": "Teravisiontech",
    "portalUrl": "https://teravisiontech.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "terra",
    "company": "Terra",
    "portalUrl": "https://jobs.lever.co/terrahq",
    "portalMode": "connector"
  },
  {
    "key": "terrapay",
    "company": "TerraPay",
    "portalUrl": "https://apply.workable.com/terrapay/",
    "portalMode": "connector"
  },
  {
    "key": "tesseralabs",
    "company": "Tessera Labs",
    "portalUrl": "https://jobs.ashbyhq.com/tessera-labs",
    "portalMode": "connector"
  },
  {
    "key": "tetherto",
    "company": "Tether.to",
    "portalUrl": "https://tether.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "tetrapak",
    "company": "Tetra Pak",
    "portalUrl": "https://jobs.tetrapak.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "tgs",
    "company": "TGS",
    "portalUrl": "https://tgs.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "thales",
    "company": "Thales",
    "portalUrl": "https://careers.thalesgroup.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "thebrandtechgroup",
    "company": "The Brandtech Group",
    "portalUrl": "https://job-boards.greenhouse.io/brandtechplus?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "thecocacolacompany",
    "company": "The Coca-Cola Company",
    "portalUrl": "https://coke.wd1.myworkdayjobs.com/coca-cola-careers?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "theenglishschool",
    "company": "The English School",
    "portalUrl": "https://app.genoma.work/jobs/the-english-school",
    "portalMode": "unsupported"
  },
  {
    "key": "theflex",
    "company": "The Flex",
    "portalUrl": "https://jobs.ashbyhq.com/The-Flex",
    "portalMode": "connector"
  },
  {
    "key": "theglobaltalentco",
    "company": "The Global Talent Co.",
    "portalUrl": "https://jobs.ashbyhq.com/the-global-talent-co",
    "portalMode": "connector"
  },
  {
    "key": "thehalotrust",
    "company": "The HALO Trust",
    "portalUrl": "https://jobs.workable.com/company/kWXcqkgF4xaftDLz1S57k7/jobs-at-the-halo-trust",
    "portalMode": "connector"
  },
  {
    "key": "thelutheranworldfederation",
    "company": "The Lutheran World Federation",
    "portalUrl": "https://lutheranworld.hire.trakstar.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "thereallygreatteachercompany",
    "company": "The Really Great Teacher Company",
    "portalUrl": "https://jobs.workable.com/company/gQLpKU9Kt5e9Trafct4m3T/jobs-at-the-really-great-teacher-company",
    "portalMode": "connector"
  },
  {
    "key": "therecapgroup",
    "company": "The Recap Group Inc.",
    "portalUrl": "https://jobs.workable.com/company/9EahjzTsR4HVrzniZMr3Tk/jobs-at-the-recap-group-inc.",
    "portalMode": "connector"
  },
  {
    "key": "theunitedfirm",
    "company": "The United Firm",
    "portalUrl": "https://job-boards.greenhouse.io/unitedfirm?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "thewardlawgrouppl",
    "company": "The Ward Law Group, PL",
    "portalUrl": "https://jobs.smartrecruiters.com/thewardlawgrouppl?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "theworldbankgroup",
    "company": "The World Bank Group",
    "portalUrl": "https://worldbankgroup.csod.com/ux/ats/careersite/1/home?c=worldbankgroup&country=co",
    "portalMode": "unsupported"
  },
  {
    "key": "thestudio",
    "company": "THE/STUDIO",
    "portalUrl": "https://thestudio.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "thermofisherscientific",
    "company": "Thermo Fisher Scientific",
    "portalUrl": "https://jobs.thermofisher.com/global/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "thinkus",
    "company": "Think Us",
    "portalUrl": "https://thinkus.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "thinkbighr",
    "company": "ThinkBig HR",
    "portalUrl": "https://thinkbighr.hiringroom.com/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "thinkwell",
    "company": "ThinkWell",
    "portalUrl": "https://jobs.workable.com/company/v5uPBFt6aNr5S5La7YRcux/jobs-at-thinkwell",
    "portalMode": "connector"
  },
  {
    "key": "thomsonreuters",
    "company": "Thomson Reuters",
    "portalUrl": "https://thomsonreuters.wd5.myworkdayjobs.com/External_Career_Site?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "thrivecart",
    "company": "ThriveCart",
    "portalUrl": "https://job-boards.greenhouse.io/thrivecart?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "tickmill",
    "company": "Tickmill",
    "portalUrl": "https://tickmill.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "tiendasisimo",
    "company": "Tiendas Ísimo",
    "portalUrl": "https://www.magneto365.com/co/empresas/isimo/empleos",
    "portalMode": "connector"
  },
  {
    "key": "tigocolombiamillicom",
    "company": "Tigo Colombia (Millicom)",
    "portalUrl": "https://tigo.wd103.myworkdayjobs.com/tigocareers?locationCountry=e8106cd6a3534f2dba6fdee2d41db89d",
    "portalMode": "connector"
  },
  {
    "key": "timeleft",
    "company": "Timeleft",
    "portalUrl": "https://job-boards.greenhouse.io/timeleft?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "tive",
    "company": "Tive",
    "portalUrl": "https://ats.rippling.com/tive-careers/jobs",
    "portalMode": "connector"
  },
  {
    "key": "todomarchl",
    "company": "Todomar Chl S.A.S",
    "portalUrl": "https://todomar.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "tokkensecurityco",
    "company": "Tokken Security Co. Ltda",
    "portalUrl": "https://tokken.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "toning",
    "company": "TONING S.A.S.",
    "portalUrl": "https://toning.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "toolsgroup",
    "company": "ToolsGroup",
    "portalUrl": "https://toolsgroup.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "topmanagement",
    "company": "Top Management",
    "portalUrl": "https://topmanagement.zohorecruit.com/jobs/careers",
    "portalMode": "unsupported"
  },
  {
    "key": "topazlatam",
    "company": "Topaz LATAM",
    "portalUrl": "https://topaz.gupy.io/",
    "portalMode": "link_only"
  },
  {
    "key": "topmanage",
    "company": "TopManage",
    "portalUrl": "https://topmanage.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "topsort",
    "company": "Topsort",
    "portalUrl": "https://job-boards.greenhouse.io/topsort?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "tostaocafepan",
    "company": "Tostao' Café & Pan",
    "portalUrl": "https://www.magneto365.com/co/empresas/tostao/empleos",
    "portalMode": "connector"
  },
  {
    "key": "totalteam",
    "company": "Totalteam",
    "portalUrl": "https://totalteam.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "tottonalsani",
    "company": "Totto (Nalsani S.A.S.)",
    "portalUrl": "https://totto.evaluar.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "tp",
    "company": "TP",
    "portalUrl": "https://careersspa-teleperformance.icims.com/jobs/search?ss=1&searchKeyword=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "tpcwirecable",
    "company": "TPC Wire & Cable",
    "portalUrl": "https://recruiting.paylocity.com/recruiting/jobs/All/baef4a8c-69dd-478d-8418-c4d0902c71c7/TPC-Wire-and-Cable",
    "portalMode": "unsupported"
  },
  {
    "key": "tradealliancecorporation",
    "company": "Trade Alliance Corporation",
    "portalUrl": "https://tradealliancecorporation.hiringroom.com/portal",
    "portalMode": "unsupported"
  },
  {
    "key": "tradequo",
    "company": "Trade Quo",
    "portalUrl": "https://tradequo.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "traffictech",
    "company": "Traffic Tech",
    "portalUrl": "https://jobs.jobvite.com/traffictech/jobs",
    "portalMode": "unsupported"
  },
  {
    "key": "traild",
    "company": "Traild",
    "portalUrl": "https://jobs.lever.co/traildsoftware",
    "portalMode": "connector"
  },
  {
    "key": "transperfect",
    "company": "TransPerfect",
    "portalUrl": "https://transperfect.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "transpormax",
    "company": "Transpormax SAS",
    "portalUrl": "https://transpormaxsas.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "transunion",
    "company": "TransUnion",
    "portalUrl": "https://transunion.wd5.myworkdayjobs.com/TransUnion?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "trashlab",
    "company": "TrashLab",
    "portalUrl": "https://jobs.gem.com/trashlab",
    "portalMode": "unsupported"
  },
  {
    "key": "triadaema",
    "company": "Triada Ema",
    "portalUrl": "https://nuestrared.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "tribebuilders",
    "company": "Tribe Builders, Inc",
    "portalUrl": "https://tribebuilders.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "triplea",
    "company": "Triple A",
    "portalUrl": "https://triplea.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "triplealianza",
    "company": "TRIPLE ALIANZA S.A.S.",
    "portalUrl": "https://triplealianza.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "tripleten",
    "company": "TripleTen",
    "portalUrl": "https://www.comeet.com/jobs/tripleten/98.008",
    "portalMode": "unsupported"
  },
  {
    "key": "trivium",
    "company": "Trivium",
    "portalUrl": "https://jobs.workable.com/company/f3obfLVHjPbtuPqNfKPUp5/jobs-at-trivium",
    "portalMode": "connector"
  },
  {
    "key": "trmlabs",
    "company": "TRM Labs",
    "portalUrl": "https://jobs.ashbyhq.com/trm-labs",
    "portalMode": "connector"
  },
  {
    "key": "truelogic",
    "company": "Truelogic",
    "portalUrl": "https://jobs.ashbyhq.com/truelogic",
    "portalMode": "connector"
  },
  {
    "key": "trustwallet",
    "company": "Trust Wallet",
    "portalUrl": "https://jobs.ashbyhq.com/trust-wallet",
    "portalMode": "connector"
  },
  {
    "key": "trybe",
    "company": "Trybe",
    "portalUrl": "https://ats.rippling.com/trybe/jobs",
    "portalMode": "connector"
  },
  {
    "key": "trycore",
    "company": "Trycore",
    "portalUrl": "https://trycore.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "tsmgholding",
    "company": "TSMG Holding",
    "portalUrl": "https://jobs.lever.co/tsmg",
    "portalMode": "connector"
  },
  {
    "key": "ttec",
    "company": "TTEC",
    "portalUrl": "https://ttec.taleo.net/careersection/10005/jobsearch.ftl",
    "portalMode": "unsupported"
  },
  {
    "key": "tumipay",
    "company": "TumiPay",
    "portalUrl": "https://tumipay.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "turiagbs",
    "company": "Turia Gbs",
    "portalUrl": "https://turia-gbs.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "turing",
    "company": "Turing",
    "portalUrl": "https://job-boards.greenhouse.io/turing?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "turnertownsend",
    "company": "Turner & Townsend",
    "portalUrl": "https://jobs.smartrecruiters.com/turnertownsend?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "tutormeeducation",
    "company": "Tutor Me Education",
    "portalUrl": "https://jobs.workable.com/company/rNy3BmHqNNJXiDf8VRZqSV/jobs-at-tutor-me-education",
    "portalMode": "connector"
  },
  {
    "key": "tuxcare",
    "company": "TuxCare",
    "portalUrl": "https://apply.workable.com/tuxcare/",
    "portalMode": "connector"
  },
  {
    "key": "tuya",
    "company": "Tuya S.A.",
    "portalUrl": "https://tuya.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "twilio",
    "company": "Twilio",
    "portalUrl": "https://job-boards.greenhouse.io/twilio?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "tyba",
    "company": "Tyba",
    "portalUrl": "https://tyba.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "tyktechnologies",
    "company": "Tyk Technologies",
    "portalUrl": "https://jobs.workable.com/company/4sHpyS72yWu9njYBrAkiVa/jobs-at-tyk-technologies",
    "portalMode": "connector"
  },
  {
    "key": "uber",
    "company": "Uber",
    "portalUrl": "https://iaziqy.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/UberCareers/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "ubisoft",
    "company": "Ubisoft",
    "portalUrl": "https://jobs.smartrecruiters.com/Ubisoft2",
    "portalMode": "unsupported"
  },
  {
    "key": "ultragroup",
    "company": "Ultragroup",
    "portalUrl": "https://linextravel.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "uncommon",
    "company": "UN/COMMON",
    "portalUrl": "https://jobs.workable.com/company/wCbiMpCaFFxttTA5WQpimz/jobs-at-un%2Fcommon",
    "portalMode": "connector"
  },
  {
    "key": "unad",
    "company": "UNAD",
    "portalUrl": "https://unad.hoytrabajas.com/ofertas-empleo-colombia",
    "portalMode": "connector"
  },
  {
    "key": "undppnud",
    "company": "UNDP (PNUD)",
    "portalUrl": "https://estm.fa.em2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "unilever",
    "company": "Unilever",
    "portalUrl": "https://careers.unilever.com/en/search-jobs/Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "unimeqorl",
    "company": "Unimeq Orl",
    "portalUrl": "https://unimeqorl.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "unisainmobiliaria",
    "company": "Unisa Inmobiliaria",
    "portalUrl": "https://unisa.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "unitriteam",
    "company": "UniTriTeam",
    "portalUrl": "https://job-boards.greenhouse.io/utt?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "universidadces",
    "company": "Universidad CES",
    "portalUrl": "https://www.magneto365.com/co/empresas/universidad-ces/empleos",
    "portalMode": "connector"
  },
  {
    "key": "universidaddelosandes",
    "company": "Universidad de los Andes",
    "portalUrl": "https://www.magneto365.com/co/empresas/uniandes/empleos",
    "portalMode": "connector"
  },
  {
    "key": "universidadicesi",
    "company": "Universidad ICESI",
    "portalUrl": "https://www.icesi.edu.co/Trabaja-con-nosotros/",
    "portalMode": "unsupported"
  },
  {
    "key": "unlimit",
    "company": "Unlimit",
    "portalUrl": "https://jobs.lever.co/unlimit",
    "portalMode": "connector"
  },
  {
    "key": "upcodes",
    "company": "UpCodes",
    "portalUrl": "https://jobs.ashbyhq.com/upcodes",
    "portalMode": "connector"
  },
  {
    "key": "uprospect",
    "company": "UPROSPECT",
    "portalUrl": "https://jobs.smartrecruiters.com/UPROSPECT?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ups",
    "company": "UPS",
    "portalUrl": "https://www.jobs-ups.com/ccsa/es/search-results",
    "portalMode": "connector"
  },
  {
    "key": "upsunitedparcelservice",
    "company": "UPS (United Parcel Service)",
    "portalUrl": "https://hcmportal.wd5.myworkdayjobs.com/Search?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "uptalentio",
    "company": "Uptalent.io",
    "portalUrl": "https://jobs.workable.com/company/8JydjimASbEswXEhX1mDWX/jobs-at-uptalent.io",
    "portalMode": "connector"
  },
  {
    "key": "upwindsecurity",
    "company": "Upwind Security",
    "portalUrl": "https://www.comeet.com/jobs/upwind/49.004",
    "portalMode": "unsupported"
  },
  {
    "key": "urbansa",
    "company": "URBANSA",
    "portalUrl": "https://urbansa.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "urbaser",
    "company": "Urbaser Colombia",
    "portalUrl": "https://urbaser.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "urrly",
    "company": "Urrly",
    "portalUrl": "https://urrly.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "uruit",
    "company": "UruIT",
    "portalUrl": "https://jobs.smartrecruiters.com/UruIT?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "utopia",
    "company": "Utopia",
    "portalUrl": "https://jobs.workable.com/company/fFJPmKEutKxpNBtuVxQEiX/jobs-at-utopia",
    "portalMode": "connector"
  },
  {
    "key": "valatam",
    "company": "Valatam",
    "portalUrl": "https://apply.workable.com/valatam/",
    "portalMode": "connector"
  },
  {
    "key": "valcetalentsolutions",
    "company": "VALCE Talent Solutions",
    "portalUrl": "https://valcetalentsolutions.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "vald",
    "company": "VALD",
    "portalUrl": "https://vald.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "valsoftcorporation",
    "company": "Valsoft Corporation",
    "portalUrl": "https://jobs.workable.com/company/i7bvgtD9zMBw8pksaJ6inV/jobs-at-valsoft-corporation",
    "portalMode": "connector"
  },
  {
    "key": "valtech",
    "company": "Valtech",
    "portalUrl": "https://job-boards.greenhouse.io/valtech?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "valutico",
    "company": "Valutico",
    "portalUrl": "https://jobs.workable.com/company/gwiow1ZuuKAB7RAMdWcLFB/jobs-at-valutico",
    "portalMode": "connector"
  },
  {
    "key": "vantagespecialtychemicals",
    "company": "VantageSpecialtyChemicals",
    "portalUrl": "https://jobs.smartrecruiters.com/vantagespecialtychemicals?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "vanti",
    "company": "VANTI S.A. ESP",
    "portalUrl": "https://www.magneto365.com/co/empresas/vanti/empleos",
    "portalMode": "connector"
  },
  {
    "key": "vaxthera",
    "company": "VaxThera",
    "portalUrl": "https://www.magneto365.com/co/empresas/vaxthera/empleos",
    "portalMode": "connector"
  },
  {
    "key": "veeamsoftware",
    "company": "Veeam Software",
    "portalUrl": "https://job-boards.greenhouse.io/veeamsoftware?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "vehicafetoyota",
    "company": "Vehicafe - Toyota",
    "portalUrl": "https://vehicafe.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "veho",
    "company": "Veho",
    "portalUrl": "https://jobs.ashbyhq.com/veho-tech-inc",
    "portalMode": "connector"
  },
  {
    "key": "velez",
    "company": "Vélez",
    "portalUrl": "https://www.magneto365.com/co/empresas/velez/empleos",
    "portalMode": "connector"
  },
  {
    "key": "velocityelectronics",
    "company": "Velocity Electronics",
    "portalUrl": "https://job-boards.greenhouse.io/velocityelectronics?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "ventureglobalsolutions",
    "company": "Venture Global Solutions",
    "portalUrl": "https://ventureglobalsolution.zohorecruit.com/jobs/Careers",
    "portalMode": "unsupported"
  },
  {
    "key": "ventusconsultores",
    "company": "Ventus Consultores S.a.s.",
    "portalUrl": "https://ventusconsultores.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "veolia",
    "company": "Veolia",
    "portalUrl": "https://jobs.smartrecruiters.com/VeoliaEnvironnementSA?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "verifone",
    "company": "Verifone",
    "portalUrl": "https://job-boards.greenhouse.io/verifone?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "veritran",
    "company": "Veritran Colombia S.A.S.",
    "portalUrl": "https://jobs.lever.co/veritran",
    "portalMode": "connector"
  },
  {
    "key": "verndale",
    "company": "Verndale",
    "portalUrl": "https://ats.rippling.com/verndale-llc/jobs",
    "portalMode": "connector"
  },
  {
    "key": "versemedical",
    "company": "Verse Medical",
    "portalUrl": "https://jobs.ashbyhq.com/versemedical",
    "portalMode": "connector"
  },
  {
    "key": "vertenvironmental",
    "company": "Vert Environmental",
    "portalUrl": "https://vert-environmental.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "vertuagent",
    "company": "Vertu Agent",
    "portalUrl": "https://jobs.workable.com/company/4tWVh9x3biHthqMLfHMiw2/jobs-at-vertu-agent",
    "portalMode": "connector"
  },
  {
    "key": "very",
    "company": "Very",
    "portalUrl": "https://veryllcfc.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "vgfmanagement",
    "company": "Vgf Management S.a.s.",
    "portalUrl": "https://vgfmanagement.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "viamericascorporation",
    "company": "Viamericas Corporation",
    "portalUrl": "https://jobs.lever.co/viamericas",
    "portalMode": "connector"
  },
  {
    "key": "vicar",
    "company": "Vicar",
    "portalUrl": "https://vicar.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "vidashoesinternational",
    "company": "Vida Shoes International",
    "portalUrl": "https://vidagroup.hire.trakstar.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "vincicompass",
    "company": "Vinci Compass",
    "portalUrl": "https://vincicompass.na.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "virtasant",
    "company": "Virtasant",
    "portalUrl": "https://virtasant.teamtailor.com/jobs",
    "portalMode": "connector"
  },
  {
    "key": "virtuagym",
    "company": "Virtuagym",
    "portalUrl": "https://jobs.smartrecruiters.com/Virtuagym?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "virtualassist",
    "company": "Virtual Assist",
    "portalUrl": "https://jobs.workable.com/company/3QZ68BGcxcSiMisP4zda5n/jobs-at-virtual-assist",
    "portalMode": "connector"
  },
  {
    "key": "virtualconstructionassistants",
    "company": "Virtual Construction Assistants",
    "portalUrl": "https://virtual-construction-assistants.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "virtuestaff",
    "company": "VirtueStaff",
    "portalUrl": "https://jobs.workable.com/company/wdzSMJCk1SxKxqjB8aXwBe/jobs-at-virtuestaff",
    "portalMode": "connector"
  },
  {
    "key": "visa",
    "company": "Visa",
    "portalUrl": "https://visa.wd5.myworkdayjobs.com/Visa?q=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "viseo",
    "company": "VISEO",
    "portalUrl": "https://viseospain.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "visionamossistemadepagocooperativo",
    "company": "Visionamos Sistema De Pago Cooperativo",
    "portalUrl": "https://visionamos.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "visualnetdesign",
    "company": "Visual Net Design",
    "portalUrl": "https://jobs.workable.com/company/hJHaKsKWxWXoDPd4nPcNG9/jobs-at-visual-net-design",
    "portalMode": "connector"
  },
  {
    "key": "vitalsaluddelcaribe",
    "company": "Vital Salud Del Caribe",
    "portalUrl": "https://vitalsalud.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "viva1a",
    "company": "VIVA1A",
    "portalUrl": "https://www.magneto365.com/co/empresas/viva1a/empleos",
    "portalMode": "connector"
  },
  {
    "key": "vivant",
    "company": "Vivant",
    "portalUrl": "https://apply.workable.com/vivant/",
    "portalMode": "connector"
  },
  {
    "key": "vml",
    "company": "VML",
    "portalUrl": "https://www.vml.com/careers",
    "portalMode": "unsupported"
  },
  {
    "key": "voestalpinehighperformancemetals",
    "company": "Voestalpine High Performance Metals Colombia S.A.",
    "portalUrl": "https://voestalpine.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "vortice",
    "company": "Vortice SAS",
    "portalUrl": "https://grupovortice.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "voxideastafi",
    "company": "Voxidea-Stafi",
    "portalUrl": "https://jobs.workable.com/company/8HpnXpopvTxsDGyFCDfDD6/jobs-at-voxidea-stafi",
    "portalMode": "connector"
  },
  {
    "key": "wagmo",
    "company": "Wagmo",
    "portalUrl": "https://jobs.ashbyhq.com/wagmo",
    "portalMode": "connector"
  },
  {
    "key": "wallstreetquants",
    "company": "WallStreetQuants",
    "portalUrl": "https://jobs.workable.com/company/huuWB94ynNdNUPLHqqqR5F/jobs-at-wallstreetquants",
    "portalMode": "connector"
  },
  {
    "key": "watiio",
    "company": "WATI.io",
    "portalUrl": "https://jobs.workable.com/company/sYuAkwkWwAW9SdiHKRYrxZ/jobs-at-wati.io",
    "portalMode": "connector"
  },
  {
    "key": "wecloneyou",
    "company": "We Clone You",
    "portalUrl": "https://jobs.workable.com/company/8gy8gCjdMPufrCHM9JqYBS/jobs-at-we-clone-you",
    "portalMode": "connector"
  },
  {
    "key": "weatherford",
    "company": "Weatherford",
    "portalUrl": "https://fa-exmi-saasfaprod1.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "weekdayai",
    "company": "Weekday AI",
    "portalUrl": "https://jobs.workable.com/company/pxG9rDgnvZm2c86JUchT1j/jobs-at-weekday-ai",
    "portalMode": "connector"
  },
  {
    "key": "weloglobal",
    "company": "Welo Global",
    "portalUrl": "https://jobs.lever.co/weloglobal",
    "portalMode": "connector"
  },
  {
    "key": "westquimica",
    "company": "West Química",
    "portalUrl": "https://idtalento.net/ofertas-de-trabajo-en/westquimica",
    "portalMode": "unsupported"
  },
  {
    "key": "wetravel",
    "company": "WeTravel",
    "portalUrl": "https://jobs.ashbyhq.com/wetravel",
    "portalMode": "connector"
  },
  {
    "key": "whippy",
    "company": "Whippy",
    "portalUrl": "https://jobs.ashbyhq.com/whippy",
    "portalMode": "connector"
  },
  {
    "key": "whizz",
    "company": "Whizz",
    "portalUrl": "https://apply.workable.com/whizz/",
    "portalMode": "connector"
  },
  {
    "key": "whop",
    "company": "Whop",
    "portalUrl": "https://jobs.ashbyhq.com/whop",
    "portalMode": "connector"
  },
  {
    "key": "widergy",
    "company": "Widergy",
    "portalUrl": "https://widergy.jobs.personio.com/",
    "portalMode": "unsupported"
  },
  {
    "key": "wingassistant",
    "company": "Wing Assistant",
    "portalUrl": "https://jobs.lever.co/getwingapp",
    "portalMode": "connector"
  },
  {
    "key": "wingzinternational",
    "company": "Wingz International",
    "portalUrl": "https://ats.rippling.com/wingz-international/jobs",
    "portalMode": "connector"
  },
  {
    "key": "winningassistants",
    "company": "Winning Assistants",
    "portalUrl": "https://jobs.workable.com/company/wrCHRawtCjDH2QcsHD7Vpp/jobs-at-winning-assistants",
    "portalMode": "connector"
  },
  {
    "key": "winona",
    "company": "Winona",
    "portalUrl": "https://jobs.ashbyhq.com/Winona",
    "portalMode": "connector"
  },
  {
    "key": "wise",
    "company": "Wise",
    "portalUrl": "https://jobs.smartrecruiters.com/wise?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "wisevu",
    "company": "Wisevu",
    "portalUrl": "https://jobs.workable.com/company/bQJuVF8huxqPhxUpkB2uxX/jobs-at-wisevu",
    "portalMode": "connector"
  },
  {
    "key": "within",
    "company": "WITHIN",
    "portalUrl": "https://job-boards.greenhouse.io/agencywithin?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "wizeline",
    "company": "Wizeline",
    "portalUrl": "https://job-boards.greenhouse.io/wizeline?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "wolkvox",
    "company": "Wolkvox",
    "portalUrl": "https://wolkvox.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "wompi",
    "company": "WOMPI S.A.S.",
    "portalUrl": "https://wompi.buk.co/trabaja-con-nosotros",
    "portalMode": "link_only"
  },
  {
    "key": "wood",
    "company": "Wood",
    "portalUrl": "https://ehif.fa.em2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
    "portalMode": "link_only"
  },
  {
    "key": "workbetternow",
    "company": "WorkBetterNow",
    "portalUrl": "https://workbetternow.pinpointhq.com/",
    "portalMode": "connector"
  },
  {
    "key": "workstate",
    "company": "Workstate",
    "portalUrl": "https://jobs.workable.com/company/vtMNUhPZTxjh6S5sb6KsYp/jobs-at-workstate",
    "portalMode": "connector"
  },
  {
    "key": "workwize",
    "company": "Workwize",
    "portalUrl": "https://job-boards.greenhouse.io/workwize?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "worldbusinesslenders",
    "company": "World Business Lenders, LLC",
    "portalUrl": "https://jobs.workable.com/company/nsA2DtLTXP3vd9cubZCcqV/jobs-at-world-business-lenders%2C-llc",
    "portalMode": "connector"
  },
  {
    "key": "worldfoodprogrammewfp",
    "company": "World Food Programme (WFP)",
    "portalUrl": "https://wd3.myworkdaysite.com/recruiting/wfp/job_openings?q=Colombia",
    "portalMode": "unsupported"
  },
  {
    "key": "worldvision",
    "company": "World Vision",
    "portalUrl": "https://worldvision.wd1.myworkdayjobs.com/WorldVisionInternational",
    "portalMode": "connector"
  },
  {
    "key": "worldly",
    "company": "Worldly",
    "portalUrl": "https://jobs.ashbyhq.com/worldly",
    "portalMode": "connector"
  },
  {
    "key": "worley",
    "company": "Worley",
    "portalUrl": "https://jobs.worley.com/careers?start=0&location=Colombia&pid=1133913841121&sort_by=distance&filter_include_remote=1&filter_include_relocation=0",
    "portalMode": "connector"
  },
  {
    "key": "wppmedia",
    "company": "WPP Media",
    "portalUrl": "https://job-boards.greenhouse.io/wppmedia?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "wptglobal",
    "company": "WPT Global",
    "portalUrl": "https://jobs.workable.com/company/qDVq4LswC31NzXJUXEWBbW/jobs-at-wpt-global",
    "portalMode": "connector"
  },
  {
    "key": "wsp",
    "company": "WSP",
    "portalUrl": "https://wsp.taleo.net/careersection/globalcareersection/jobsearch.ftl",
    "portalMode": "unsupported"
  },
  {
    "key": "xm",
    "company": "XM",
    "portalUrl": "https://www.magneto365.com/co/empresas/xm/empleos",
    "portalMode": "connector"
  },
  {
    "key": "yara",
    "company": "YARA COLOMBIA S.A.",
    "portalUrl": "https://jobs.yara.com/search/?q=&locationsearch=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "yiyienglish",
    "company": "YiYiEnglish",
    "portalUrl": "https://yiyienglish.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "yuno",
    "company": "Yuno",
    "portalUrl": "https://jobs.lever.co/yuno",
    "portalMode": "connector"
  },
  {
    "key": "yuxiglobal",
    "company": "Yuxi Global",
    "portalUrl": "https://jobs.smartrecruiters.com/YuxiGlobal1?location=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "zealgroup",
    "company": "Zeal Group",
    "portalUrl": "https://jobs.workable.com/company/dc5EH8GvqmpfxZUC46wv67/jobs-at-zeal-group",
    "portalMode": "connector"
  },
  {
    "key": "zelh",
    "company": "Zelh",
    "portalUrl": "https://zelh.recruitee.com/",
    "portalMode": "connector"
  },
  {
    "key": "zencore",
    "company": "Zencore",
    "portalUrl": "https://jobs.lever.co/zencore",
    "portalMode": "connector"
  },
  {
    "key": "zicasso",
    "company": "Zicasso",
    "portalUrl": "https://jobs.workable.com/company/fLvS67BmU4kDJunDopYeKf/jobs-at-zicasso",
    "portalMode": "connector"
  },
  {
    "key": "zimmerbiomet",
    "company": "Zimmer Biomet",
    "portalUrl": "https://careers.zimmerbiomet.com/us/en/search-results?country=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "zinobe",
    "company": "Zinobe",
    "portalUrl": "https://zinobe.bamboohr.com/careers",
    "portalMode": "connector"
  },
  {
    "key": "zipdev",
    "company": "Zipdev",
    "portalUrl": "https://jobs.workable.com/company/qoJNNPNYZxvPWh8dKtNN9t/jobs-at-zipdev",
    "portalMode": "connector"
  },
  {
    "key": "zoefinancial",
    "company": "Zoe Financial",
    "portalUrl": "https://zoe-financial.breezy.hr/",
    "portalMode": "connector"
  },
  {
    "key": "zonarsystems",
    "company": "Zonar Systems",
    "portalUrl": "https://zonar.applytojob.com/apply",
    "portalMode": "unsupported"
  },
  {
    "key": "zoneco",
    "company": "Zone & Co",
    "portalUrl": "https://job-boards.greenhouse.io/zonecompanysoftwareconsultingllc?query=Colombia",
    "portalMode": "connector"
  },
  {
    "key": "zurich",
    "company": "Zurich Colombia",
    "portalUrl": "https://www.careers.zurich.com/search/?createNewAlert=false&q=&locationsearch=Colombia",
    "portalMode": "connector"
  }
];

const CATALOG_BY_KEY: ReadonlyMap<string, VerifiedOfficialPortalEntry> = new Map(
  VERIFIED_OFFICIAL_PORTALS_CO.map((entry) => [entry.key, entry])
);

export async function collectAllOfficialCompanyPages(
  fetchPage: (limit: number, offset: number) => Promise<{ companies: { company: string; count: number }[]; total: number }>,
  pageSize = 100,
  maxPages = 25
): Promise<{ company: string; count: number }[]> {
  const first = await fetchPage(pageSize, 0);
  const all = [...first.companies];
  if (first.total <= all.length || first.companies.length === 0) return all;
  const totalPages = Math.min(maxPages, Math.ceil(first.total / pageSize));
  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, idx) => fetchPage(pageSize, (idx + 1) * pageSize))
  );
  for (const page of rest) all.push(...page.companies);
  return all;
}

export function mergeOfficialCompaniesWithVerifiedCatalog(
  liveOfficialCompanies: readonly { company: string; count: number }[],
  rawQuery: string,
  limit: number,
  offset: number
): {
  companies: MergedOfficialCompanyItem[];
  total: number;
  activeOfficialTotal: number;
  verifiedCatalogTotal: number;
  hasMore: boolean;
} {
  const foldedQuery = foldName(rawQuery.trim());
  const matchesQuery = (name: string): boolean =>
    foldedQuery.length === 0 || foldName(name).includes(foldedQuery);

  const seenKeys = new Set<string>();
  const activeItems: MergedOfficialCompanyItem[] = [];

  for (const live of liveOfficialCompanies) {
    if (live.count <= 0) continue;
    const key = companyKey(live.company);
    if (!key || isPlaceholderKey(key) || seenKeys.has(key)) continue;
    seenKeys.add(key);
    if (!matchesQuery(live.company)) continue;
    const catalogMatch = CATALOG_BY_KEY.get(key);
    activeItems.push({
      company: live.company,
      count: live.count,
      portalUrl: catalogMatch?.portalUrl ?? null,
      portalMode: "active"
    });
  }

  const inactiveItems: MergedOfficialCompanyItem[] = [];
  for (const entry of VERIFIED_OFFICIAL_PORTALS_CO) {
    if (seenKeys.has(entry.key)) continue;
    if (!matchesQuery(entry.company)) continue;
    inactiveItems.push({
      company: entry.company,
      count: 0,
      portalUrl: entry.portalUrl,
      portalMode: entry.portalMode
    });
  }

  const combined = [...activeItems, ...inactiveItems];
  const safeOffset = Math.max(0, Math.floor(offset));
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const page = combined.slice(safeOffset, safeOffset + safeLimit);

  return {
    companies: page,
    total: combined.length,
    activeOfficialTotal: activeItems.length,
    verifiedCatalogTotal: VERIFIED_OFFICIAL_PORTALS_CO.length,
    hasMore: safeOffset + safeLimit < combined.length
  };
}
