import { NextResponse } from 'next/server';
import { CURATED_SECTORS } from '../../../../data/discover-taxonomy';

export async function GET() {
  return NextResponse.json({
    sectors: CURATED_SECTORS.map((sector) => ({
      slug: sector.slug,
      name: sector.name,
      industryGroups: sector.industryGroups,
      themes: sector.themes.map((theme) => ({
        slug: theme.slug,
        name: theme.name,
        industryGroups: theme.industryGroups,
      })),
    })),
  });
}
