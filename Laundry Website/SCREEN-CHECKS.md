# Screen checks: iPhone, iPad, and Messenger

What reached customers looking broken, how each cause was found, and what to do before publishing.

Every browser on an iPhone draws pages with Safari's engine, and so does the one inside Messenger. It doesn't run on a
Windows PC, so a page can look right in Chrome there and still be broken on an iPhone or iPad.

## Before publishing

1. Run `npm run build`, then `npm run check:screens`. It opens the site at 12 phone, iPad, and laptop sizes and must pass.
2. Look at the pictures it saves in `.screens/`. The check only knows the mistakes listed below. A person can see new ones.
3. After it is live, open the site on a real iPhone and a real iPad, once in Safari and once from a link in Messenger:
   - **About us:** press **Spin**. The door is a perfect circle, and the water stays inside it. Press **Stop**, and the
     other logo fills the door.
   - **Why us:** open all three napkins. No words touch or cross the edge.
   - **Every section:** nothing is cut off, and the page doesn't move sideways.
   - Turn the iPad sideways and look at About us and Why us again.
4. Until step 3 is done, say "not checked on a real iPhone or iPad".

## What went wrong, and the rule that prevents it

| What people saw                         | Cause                                                                                                | Rule                                                                                              |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| The washer door was an oval             | `aspect-ratio` together with `padding` in %. Safari seems to add the padding to the height again     | Give the box a `width` and a `height`                                                             |
| The water spilled out of the door       | A drawing (`svg`) placed with `inset`, with `width` and `height` on `auto`. Safari drew it too large | Give an `svg` or `img` a `width` and a `height`, even when `inset` is set                         |
| Napkin words ran off the top and bottom | Words sized to the screen (`vw`) in a box of another size. The iPad made 8 lines where Chrome made 6 | Size the words to their box (`cqi`), use `text-wrap: wrap`, and leave room for a third more lines |

The causes come from screenshots and from comparing with Chrome, not from testing in Safari itself.

## When someone sends a screenshot of a bug

1. **Write down where it happened:** the device, the app (Safari or Messenger), and which way it was turned.
2. **Work out the screen size.** Compare something in the picture with its size in the code. An iPad picture 2000 pixels
   wide was a page 1180 wide. Messenger's bars take some of the height.
3. **Open the site at that size in Chrome.** If it is broken there too, fix it as usual.
4. **If Chrome looks right,** measure the broken part in the picture and compare it with Chrome. The door was about 36px
   too tall, nearly twice its ring, which pointed to the padding.
5. **Look for sizes the browser has to work out:** `auto`, `aspect-ratio`, percentages, and text wrapping. Replace them
   with exact sizes.
6. **Search the other styles** for the same pattern.
7. **Add the mistake** to the table above and to `scripts/check-screens.mjs`. Check that the script fails on the old
   version and passes on the new one.
8. **Ask the person who reported it** to refresh the page and look again.
