import type { Check } from '@thebooleanjulian/world/game/checks.ts';
/** The ERP gantries that OpenStreetMap doesn't map are placed by us from LTA's names (erp-rates.ts), and the markings and signs are
 * drawn from LTA's description, so they need a look. */
export const CHECKS: Check[] = [
  { id: 'erp-kpe-defu', at: ['KPE-S', 2200], look: 'ERP gantry 50, KPE after Defu Flyover: is it at the right spot? Morning peak should show $5.00.' },
  { id: 'erp-aye-jth', at: ['AYE-E', 13350], look: 'ERP gantry 52, AYE after Jurong Town Hall Road: right spot? Also the blue ERP ovals in the lanes and the Charge Zone sign.' },
  { id: 'erp-aye-alexandra', at: ['AYE-E', 20150], look: 'ERP gantry 36, AYE before Alexandra Road: right spot?' },
  { id: 'erp-aye-nbv', at: ['AYE-W', 7800], look: 'ERP gantry 41, AYE towards Tuas after North Buona Vista Road: right spot? Evening peak should show $3.00.' },
  { id: 'erp-bke', at: ['BKE-S', 9200], look: 'ERP gantry 54, BKE between Dairy Farm Road and the PIE: right spot?' },
  { id: 'erp-cte-braddell', at: ['CTE-S', 4700], look: 'ERP gantries 35 and 31 on the CTE either side of Braddell Road: right spots, and does the rate board face you?' },
  { id: 'erp-cte-pie', at: ['CTE-N', 8050], look: 'ERP gantries 51 and 46 on the CTE northbound by the PIE: right spots?' },
  { id: 'erp-ecp-city', at: ['ECP-W', 13900], look: 'ERP gantry 30, ECP towards the city: right spot?' },
  { id: 'erp-mce-west', at: ['MCE-W', 2300], look: 'ERP gantries 90 and 91, MCE westbound: right spots?' },
  { id: 'erp-pie-adam', at: ['PIE-E', 20700], look: 'ERP gantry 37, PIE after Adam Road: right spot?' },
  { id: 'erp-pie-eunos', at: ['PIE-W', 8500], look: 'ERP gantry 65, PIE before Eunos Link: right spot?' },
  { id: 'erp-idle-kpe', at: ['KPE-N', 6200], look: 'An ERP gantry LTA no longer charges at: it should stand bare, with no rate board, and not beep.' },
];
