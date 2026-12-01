/* Seen On Instagram */
import { ArrowUpRight } from "lucide-react";

import Photo from "@/components/storefront/Photo";
import { useSettings } from "@/store/tanstackStore/queries/site";
import { livePosts } from "@/utils/instagram";

/**
 * The piece as people wear it: up to six photos set in the admin (the
 * product's Seen on Instagram), each opening its post on Instagram. Nothing
 * shows until a post has a photo and a real link.
 */
export default function SeenOnInstagram({ product: p }) {
  const { data: settings } = useSettings();
  const posts = livePosts(p.instagram);
  if (!posts.length) return null;

  return (
    <section className="wrap border-t border-line py-14 lg:py-20" aria-label="Seen on Instagram">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="kicker">As worn</p>
          <h2 className="text-[clamp(1.5rem,2.4vw,2rem)]">Seen on Instagram</h2>
        </div>
        {settings?.instagram && (
          <a href={settings.instagram} target="_blank" rel="noopener noreferrer" className="link-arrow inline-flex min-h-11 items-center gap-1">
            Follow us <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>
      {/* A row that scrolls sideways on a phone, a grid from a tablet up */}
      <ul className="m-0 -mx-4 flex list-none snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-6">
        {posts.map((post) => (
          <li key={post.id} className="w-[42vw] shrink-0 snap-start sm:w-auto">
            <a href={post.postUrl} target="_blank" rel="noopener noreferrer" className="group block" aria-label={`Open ${post.handle ? `${post.handle}'s` : "the"} post on Instagram`}>
              <span className="relative block aspect-[4/5] overflow-hidden bg-sand-100">
                <Photo photo={post.photo} label={`${p.name} on Instagram`} labels={false} className="absolute inset-0 transition-transform duration-700 ease-q group-hover:scale-[1.04]" />
              </span>
              {post.handle && <span className="mt-2 block truncate text-[0.82rem] text-ink-3 group-hover:text-ink">{post.handle}</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
