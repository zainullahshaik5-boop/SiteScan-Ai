import type { BuildingPolygon, PriorityWeights, PriorityZone, AssessmentSummary, Assessment, SampleImagePair } from '../types/domain.ts';

export const SAMPLE_IMAGE_PAIRS: SampleImagePair[] = [
  {
    id: 'sample-coastal-storm',
    title: 'Coastal Residential Block — Storm & Flood Sample',
    disasterType: 'flood',
    sectorLabel: 'Residential Grid (Synthetic Demo Sector A)',
    description:
      'Synthetic nadir pre/post satellite pair depicting coastal storm wind damage, blue emergency tarps, exposed rafters, and eastern block floodwater pooling. Coordinates are pixel-only.',
    preImageUrl: '/src/assets/images/sat_urban_pre_1798002342629.jpg',
    postImageUrl: '/src/assets/images/sat_urban_post_1798002343113.jpg',
    width: 1200,
    height: 900,
    georeferenced: false,
    isDemoSample: true,
    polygons: [
      {
        id: 'u-b01',
        label: 'Block A-01',
        zoneName: 'Zone West-North',
        damageClass: 'minor_damage',
        confidence: 0.78,
        points: [[262, 85], [304, 85], [304, 152], [262, 152]],
        footprintAreaPx: 2814,
        estimatedImpactNote: 'Light roof surface wear observed against pre-event frame.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b02',
        label: 'Block A-02',
        zoneName: 'Zone West-North',
        damageClass: 'major_damage',
        confidence: 0.86,
        points: [[312, 86], [348, 86], [348, 154], [312, 154]],
        footprintAreaPx: 2448,
        estimatedImpactNote: 'Exposed structural rafters across majority of roof plane.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b03',
        label: 'Block A-03',
        zoneName: 'Zone Central-North',
        damageClass: 'no_damage',
        confidence: 0.82,
        points: [[402, 84], [435, 84], [435, 148], [402, 148]],
        footprintAreaPx: 2112,
        estimatedImpactNote: 'Roof deck appears intact; surrounding yard shows light debris.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b04',
        label: 'Block A-04',
        zoneName: 'Zone Central-North',
        damageClass: 'minor_damage',
        confidence: 0.74,
        points: [[445, 84], [481, 84], [481, 148], [445, 148]],
        footprintAreaPx: 2304,
        estimatedImpactNote: 'Minor edge shingle displacement and adjacent fallen limb.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b05',
        label: 'Block A-05',
        zoneName: 'Zone East-North',
        damageClass: 'major_damage',
        confidence: 0.89,
        points: [[584, 78], [620, 78], [620, 142], [584, 142]],
        footprintAreaPx: 2304,
        estimatedImpactNote: 'Emergency blue tarping covers northern ridge breach.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b06',
        label: 'Block B-01',
        zoneName: 'Zone West-Mid',
        damageClass: 'minor_damage',
        confidence: 0.79,
        points: [[262, 316], [296, 316], [296, 384], [262, 384]],
        footprintAreaPx: 2312,
        estimatedImpactNote: 'Small temporary tarp patch along west eaves.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b07',
        label: 'Block B-02',
        zoneName: 'Zone Central-Mid',
        damageClass: 'destroyed',
        confidence: 0.91,
        points: [[398, 318], [435, 318], [435, 382], [398, 382]],
        footprintAreaPx: 2368,
        estimatedImpactNote: 'Extensive roof truss failure with scattered debris ring.',
        verificationStatus: 'flagged_for_ground_check',
      },
      {
        id: 'u-b08',
        label: 'Block B-03',
        zoneName: 'Zone Central-Mid',
        damageClass: 'major_damage',
        confidence: 0.87,
        points: [[445, 318], [483, 318], [483, 384], [445, 384]],
        footprintAreaPx: 2508,
        estimatedImpactNote: 'Large tarp spanning east slope following wind uplift.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b09',
        label: 'Block B-04',
        zoneName: 'Zone Central-Mid',
        damageClass: 'destroyed',
        confidence: 0.9,
        points: [[446, 398], [486, 398], [486, 466], [446, 466]],
        footprintAreaPx: 2720,
        estimatedImpactNote: 'Majority of roof deck missing with exposed interior framing.',
        verificationStatus: 'flagged_for_ground_check',
      },
      {
        id: 'u-b10',
        label: 'Block B-05',
        zoneName: 'Zone East-Mid',
        damageClass: 'major_damage',
        confidence: 0.88,
        points: [[534, 316], [568, 316], [568, 380], [534, 380]],
        footprintAreaPx: 2176,
        estimatedImpactNote: 'High-contrast blue tarp covering collapsed gable section.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b11',
        label: 'Block B-06',
        zoneName: 'Zone East-Mid',
        damageClass: 'destroyed',
        confidence: 0.92,
        points: [[584, 314], [620, 314], [620, 382], [584, 382]],
        footprintAreaPx: 2448,
        estimatedImpactNote: 'Severe structural roof loss; priority visual inspection suggested.',
        verificationStatus: 'flagged_for_ground_check',
      },
      {
        id: 'u-b12',
        label: 'Block C-01',
        zoneName: 'Zone Flood Basin',
        damageClass: 'destroyed',
        confidence: 0.88,
        points: [[584, 570], [624, 570], [624, 636], [584, 636]],
        footprintAreaPx: 2640,
        estimatedImpactNote: 'Standing floodwater surrounds perimeter; severe roof compromise.',
        verificationStatus: 'flagged_for_ground_check',
      },
      {
        id: 'u-b13',
        label: 'Block C-02',
        zoneName: 'Zone Flood Basin',
        damageClass: 'major_damage',
        confidence: 0.85,
        points: [[664, 540], [705, 540], [705, 610], [664, 610]],
        footprintAreaPx: 2870,
        estimatedImpactNote: 'Inundated access roads and probable lower-floor water intrusion.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b14',
        label: 'Block C-03',
        zoneName: 'Zone Flood Basin',
        damageClass: 'major_damage',
        confidence: 0.84,
        points: [[718, 538], [755, 538], [755, 608], [718, 608]],
        footprintAreaPx: 2590,
        estimatedImpactNote: 'Deep standing surface water adjacent to foundation.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b15',
        label: 'Block C-04',
        zoneName: 'Zone Shoreline',
        damageClass: 'major_damage',
        confidence: 0.87,
        points: [[818, 408], [872, 408], [872, 470], [818, 470]],
        footprintAreaPx: 3348,
        estimatedImpactNote: 'Coastal surge debris and partial tarp coverage visible.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b16',
        label: 'Block C-05',
        zoneName: 'Zone West-Mid',
        damageClass: 'no_damage',
        confidence: 0.81,
        points: [[310, 560], [348, 560], [348, 624], [310, 624]],
        footprintAreaPx: 2432,
        estimatedImpactNote: 'Structure footprint appears undamaged relative to baseline.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b17',
        label: 'Block D-01',
        zoneName: 'Zone South-Mid',
        damageClass: 'major_damage',
        confidence: 0.83,
        points: [[262, 738], [298, 738], [298, 804], [262, 804]],
        footprintAreaPx: 2376,
        estimatedImpactNote: 'Exposed rafters along central ridge line.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'u-b18',
        label: 'Block D-02',
        zoneName: 'Zone South-Mid',
        damageClass: 'no_damage',
        confidence: 0.8,
        points: [[396, 732], [435, 732], [435, 802], [396, 802]],
        footprintAreaPx: 2730,
        estimatedImpactNote: 'Intact roof profile with no major pooling detected.',
        verificationStatus: 'preliminary',
      },
    ],
  },
  {
    id: 'sample-industrial-seismic',
    title: 'Logistics & Harbor Warehouse District — Seismic Sample',
    disasterType: 'earthquake',
    sectorLabel: 'Industrial District (Synthetic Demo Sector B)',
    description:
      'Synthetic nadir pre/post satellite pair showing collapsed steel-truss warehouse bays, cracked concrete aprons, and displaced freight containers. Coordinates are pixel-only.',
    preImageUrl: '/src/assets/images/sat_industrial_pre_1798002343500.jpg',
    postImageUrl: '/src/assets/images/sat_industrial_post_1798002345340.jpg',
    width: 1200,
    height: 900,
    georeferenced: false,
    isDemoSample: true,
    polygons: [
      {
        id: 'i-b01',
        label: 'Warehouse Bay A',
        zoneName: 'Central Logistics Complex',
        damageClass: 'major_damage',
        confidence: 0.9,
        points: [[198, 240], [314, 240], [314, 548], [198, 548]],
        footprintAreaPx: 35728,
        estimatedImpactNote: 'Southern roof span collapsed inward; northern cladding remains partially seated.',
        verificationStatus: 'flagged_for_ground_check',
      },
      {
        id: 'i-b02',
        label: 'Warehouse Bay B',
        zoneName: 'Central Logistics Complex',
        damageClass: 'destroyed',
        confidence: 0.95,
        points: [[318, 240], [442, 240], [442, 548], [318, 548]],
        footprintAreaPx: 38192,
        estimatedImpactNote: 'Full mid-span collapse with twisted steel trusses and rubble field.',
        verificationStatus: 'flagged_for_ground_check',
      },
      {
        id: 'i-b03',
        label: 'Warehouse Bay C',
        zoneName: 'Central Logistics Complex',
        damageClass: 'destroyed',
        confidence: 0.94,
        points: [[445, 240], [562, 240], [562, 548], [445, 548]],
        footprintAreaPx: 36036,
        estimatedImpactNote: 'Extensive roof shear and debris spill toward southern loading docks.',
        verificationStatus: 'flagged_for_ground_check',
      },
      {
        id: 'i-b04',
        label: 'East Transit Depot',
        zoneName: 'East Freight Corridor',
        damageClass: 'destroyed',
        confidence: 0.93,
        points: [[676, 236], [806, 236], [806, 698], [676, 698]],
        footprintAreaPx: 60060,
        estimatedImpactNote: 'Dual-bay collapse across upper and central roof decking.',
        verificationStatus: 'flagged_for_ground_check',
      },
      {
        id: 'i-b05',
        label: 'North Annex 01',
        zoneName: 'North Yard',
        damageClass: 'destroyed',
        confidence: 0.89,
        points: [[275, 4], [420, 4], [420, 146], [275, 146]],
        footprintAreaPx: 20590,
        estimatedImpactNote: 'Complete structural rubble footprint visible inside wall perimeter.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'i-b06',
        label: 'North Annex 02',
        zoneName: 'North Yard',
        damageClass: 'minor_damage',
        confidence: 0.77,
        points: [[562, 4], [648, 4], [648, 120], [562, 120]],
        footprintAreaPx: 9976,
        estimatedImpactNote: 'Localized skylight/roof panel puncture on southern edge.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'i-b07',
        label: 'North Annex 03',
        zoneName: 'North Yard',
        damageClass: 'no_damage',
        confidence: 0.84,
        points: [[654, 4], [804, 4], [804, 122], [654, 122]],
        footprintAreaPx: 17700,
        estimatedImpactNote: 'Roof ridges remain linear with minimal exterior debris.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'i-b08',
        label: 'Rail Siding Unit',
        zoneName: 'West Rail Sector',
        damageClass: 'minor_damage',
        confidence: 0.8,
        points: [[14, 460], [114, 460], [114, 692], [14, 692]],
        footprintAreaPx: 23200,
        estimatedImpactNote: 'Small breach along southeast roof corner; tracks appear clear.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'i-b09',
        label: 'South Cold Storage',
        zoneName: 'South Apron Sector',
        damageClass: 'major_damage',
        confidence: 0.86,
        points: [[188, 848], [332, 848], [332, 996], [188, 996]],
        footprintAreaPx: 21312,
        estimatedImpactNote: 'Localized roof perforation near loading edge.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'i-b10',
        label: 'South Dispatch Bay',
        zoneName: 'South Apron Sector',
        damageClass: 'major_damage',
        confidence: 0.88,
        points: [[416, 846], [562, 846], [562, 996], [416, 996]],
        footprintAreaPx: 21900,
        estimatedImpactNote: 'Right-hand roof section caved with exposed steel framing.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'i-b11',
        label: 'East Gate Office',
        zoneName: 'East Freight Corridor',
        damageClass: 'no_damage',
        confidence: 0.83,
        points: [[916, 476], [996, 476], [996, 720], [916, 720]],
        footprintAreaPx: 19520,
        estimatedImpactNote: 'Standing roof geometry intact relative to baseline frame.',
        verificationStatus: 'preliminary',
      },
      {
        id: 'i-b12',
        label: 'West Corner Shed',
        zoneName: 'West Rail Sector',
        damageClass: 'no_damage',
        confidence: 0.79,
        points: [[198, 4], [272, 4], [272, 114], [198, 114]],
        footprintAreaPx: 8140,
        estimatedImpactNote: 'No major exterior deformation identified from overhead view.',
        verificationStatus: 'preliminary',
      },
    ],
  },
];

export function computeSummary(polygons: BuildingPolygon[]): AssessmentSummary {
  const noDamage = polygons.filter((p) => p.damageClass === 'no_damage').length;
  const minorDamage = polygons.filter((p) => p.damageClass === 'minor_damage').length;
  const majorDamage = polygons.filter((p) => p.damageClass === 'major_damage').length;
  const destroyed = polygons.filter((p) => p.damageClass === 'destroyed').length;
  const totalBuildings = polygons.length;
  const damagedBuildings = minorDamage + majorDamage + destroyed;
  const meanConfidence =
    totalBuildings > 0
      ? Number((polygons.reduce((sum, p) => sum + p.confidence, 0) / totalBuildings).toFixed(3))
      : 0;

  return {
    totalBuildings,
    noDamage,
    minorDamage,
    majorDamage,
    destroyed,
    damagedBuildings,
    meanConfidence,
    criticalCount: destroyed + majorDamage,
  };
}

export function computePriorityZones(
  assessments: Assessment[],
  weights: PriorityWeights
): PriorityZone[] {
  const zones: PriorityZone[] = [];

  for (const assessment of assessments) {
    const grouped = new Map<string, BuildingPolygon[]>();
    for (const poly of assessment.polygons) {
      const list = grouped.get(poly.zoneName) ?? [];
      list.push(poly);
      grouped.set(poly.zoneName, list);
    }

    for (const [zoneName, polys] of grouped.entries()) {
      const destroyed = polys.filter((p) => p.damageClass === 'destroyed').length;
      const majorDamage = polys.filter((p) => p.damageClass === 'major_damage').length;
      const minorDamage = polys.filter((p) => p.damageClass === 'minor_damage').length;
      const noDamage = polys.filter((p) => p.damageClass === 'no_damage').length;
      const totalBuildings = polys.length;
      const meanConfidence =
        totalBuildings > 0
          ? Number((polys.reduce((s, p) => s + p.confidence, 0) / totalBuildings).toFixed(3))
          : 0;

      const rawWeighted =
        destroyed * weights.destroyed +
        majorDamage * weights.majorDamage +
        minorDamage * weights.minorDamage;
      const densityBonus = Math.log10(totalBuildings + 1) * weights.densityFactor;
      const severityScore = Number(
        Math.min(100, (rawWeighted / Math.max(totalBuildings, 1)) * 18 + densityBonus * 10).toFixed(1)
      );

      let priorityTier: PriorityZone['priorityTier'] = 'Low';
      if (severityScore >= 68) priorityTier = 'Critical';
      else if (severityScore >= 46) priorityTier = 'High';
      else if (severityScore >= 24) priorityTier = 'Moderate';

      const formulaBreakdown = `((${destroyed}×${weights.destroyed} + ${majorDamage}×${weights.majorDamage} + ${minorDamage}×${weights.minorDamage}) / ${totalBuildings})×18 + log10(${totalBuildings}+1)×${weights.densityFactor}×10 = ${severityScore}`;

      zones.push({
        id: `${assessment.id}::${zoneName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        assessmentId: assessment.id,
        assessmentTitle: assessment.title,
        zoneName,
        disasterType: assessment.disasterType,
        totalBuildings,
        destroyed,
        majorDamage,
        minorDamage,
        noDamage,
        meanConfidence,
        severityScore,
        priorityTier,
        formulaBreakdown,
        isDemoData: assessment.isDemoData,
      });
    }
  }

  return zones.sort((a, b) => b.severityScore - a.severityScore);
}
