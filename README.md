# Marketplace Pickup Planner

**Version 2.3.8 · Desktop Chrome**

Import your saved Facebook Marketplace listings, group them by pickup area, and compare pickups before opening a route in Google Maps.

## Install or update

1. Extract `Marketplace-Pickup-Planner.zip`.
2. For a first install, open `chrome://extensions`, turn on **Developer mode**, and click **Load unpacked**. Select the extracted folder containing `manifest.json`.
3. For an update, overwrite the files in the folder Chrome already uses. Keep the existing extension installed to preserve saved data. At `chrome://extensions`, click **Reload** on Marketplace Pickup Planner and verify version **2.3.8**. Close any old planner tab.
4. Pin Marketplace Pickup Planner from Chrome’s extensions menu for easy access.

## Sync your saved listings

1. In the Chrome profile you use for Facebook, open [Marketplace Saved](https://www.facebook.com/marketplace/you/saved/).
2. Click the **Marketplace Pickup Planner** icon while the Facebook Saved tab is active. Leave that tab open while the extension scrolls. The planner opens when the scan finishes.
3. Check the sync message at the top. A complete scan adds new listings and removes planner entries absent from Facebook Saved. Your title and pickup-location edits are kept for listings that are still saved.

If the scan times out, finds a button for more listings, or cannot confirm that an empty page really is empty, it keeps your previous entries. Load any remaining items and scan again.

The planner groups listings by state and area. Listings marked **Sold** appear together below the main groups. The thumbnail comes from the first image the scanner finds on the saved card.

## Plan pickups

- Edit **Pickup location** with a town and state or a confirmed meetup address. Listings without a recognized town and state appear under **Location unknown**.
- Select up to five listings and click **Open selected pickups in Google Maps**. Stops follow the planner’s selection list order. The start ZIP defaults to **21030**. Change it to your starting location or clear it to start from the first pickup.
- To compare pairs, select two to five listings and click **Calculate distances**. This shows approximate straight-line distances, while Google Maps shows driving routes.

## Remove a listing

Click **Remove** and confirm to unsave the listing on Facebook and remove it from the planner. Chrome may ask for Facebook access. If the extension cannot verify the change, it opens the listing for you to check. You can also unsave the item directly on Facebook and run a new sync.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| Old listings still appear | Check the scan message. If it says previous entries were kept, load more listings on Facebook if available, then scan again from the Saved tab. |
| A row says **No photo** | Rescan after the photos load on Facebook Saved. The placeholder appears if the scanner cannot find the photo or its URL fails to load. |
| A title appears as a period | Edit it in the **Title** field. The planner preserves saved title edits across scans. |
| Remove reports a manifest permission error | Verify that Chrome is running version 2.3.8, reload the extension, and reopen the planner. |

## Where listing data goes

The planner stores imported listing details and your edits in your Chrome profile. Listing photos load from Facebook’s image servers. Opening a route sends the chosen stops to Google Maps. Distance comparisons send pickup locations to Open-Meteo or the U.S. Census Geocoder.
