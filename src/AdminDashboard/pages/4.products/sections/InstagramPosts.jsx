/* Seen On Instagram (product editor) */
import Field from "@/components/ui/Field";
import ImageUploader from "@/AdminDashboard/components/ImageUploader";
import ListEditor from "@/AdminDashboard/components/ListEditor";
import { isInstagramUrl } from "@/utils/instagram";

const newPost = () => ({ id: `ig-${Date.now().toString(36)}`, photo: null, postUrl: "", handle: "" });

/**
 * Posts of this piece being worn, shown in a strip under it on its page.
 * Each is a photo uploaded here (Instagram's own images can't be shown on
 * another site) and the link to the post, so a tap opens it on Instagram.
 */
export default function InstagramPosts({ posts = [], onChange }) {
  return (
    <ListEditor
      items={posts}
      onChange={onChange}
      newItem={newPost}
      max={6}
      addLabel="Add a post"
      itemLabel={(it, i) => it.handle || `Post ${i + 1}`}
      render={(it, update) => (
        <div className="grid gap-4 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
          <ImageUploader single folder="products" value={it.photo ? [it.photo] : []} onChange={(photos) => update({ photo: photos[0] ?? null })} />
          <div className="grid content-start gap-4">
            <Field
              label="Link to the post"
              type="url"
              value={it.postUrl}
              placeholder="https://www.instagram.com/p/…"
              onChange={(e) => update({ postUrl: e.target.value.trim() })}
              error={it.postUrl && !isInstagramUrl(it.postUrl) ? "Paste the link to an Instagram post or reel." : undefined}
            />
            <Field label="Whose post (optional)" value={it.handle ?? ""} placeholder="@name" maxLength={40} onChange={(e) => update({ handle: e.target.value })} />
          </div>
        </div>
      )}
    />
  );
}
