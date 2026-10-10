/**
 * Opens the phone's share sheet for a link. Without one (most desktops), or
 * if sharing fails, copies the link instead and says so in a toast. A
 * share the player cancels does nothing.
 */
export async function shareLink(
  { title, url }: { title: string; url: string },
  toast: (message: string) => void,
): Promise<void> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  try {
    // navigator.clipboard is missing outside secure contexts; that throws here too.
    await navigator.clipboard.writeText(url);
    toast("Link copied");
  } catch {
    toast("Couldn’t copy the link");
  }
}
