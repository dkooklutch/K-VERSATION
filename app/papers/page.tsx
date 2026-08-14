import type { Metadata } from 'next'
import ArchiveClient from '@/components/ArchiveClient'
import { getPublishedPapers } from '@/lib/public-content'

export const metadata: Metadata = { title: 'Studio', description: 'Writing, recorded reflections, and cultural work by Daniel Koo.' }

export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function StudioPage() {
  const pieces = await getPublishedPapers(), collectionPdf = pieces.find(piece => piece.collectionPdfUrl)?.collectionPdfUrl
  return <><header className="page-hero"><div className="eyebrow">Archive / Studio</div><h1>STUDIO</h1><div className="page-hero-grid"><span>Made by Daniel Koo.</span><div><p>Writing, recorded reflections, and cultural work that stays with a question beyond the first answer.</p>{collectionPdf && <a className="text-link" href={collectionPdf} target="_blank" rel="noreferrer">Current written collection <span>↗</span></a>}</div></div></header><ArchiveClient type="papers" items={pieces.map(piece => ({ slug: piece.slug, title: piece.title, image: piece.image, category: piece.category, date: piece.archiveDate, metric: piece.readingTime, description: piece.subtitle || piece.summary, views: piece.views, reactions: piece.reactions, sample: piece.sample }))} /></>
}
