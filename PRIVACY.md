# Wonder Maps privacy policy

Last updated: 22 December 2026 (hiking trails added)

Wonder Maps is a Chrome extension that restyles Google Maps™ with shaded relief and classic atlas colours.

## What Wonder Maps collects

Nothing. Wonder Maps has no accounts, no analytics, no tracking and no advertising. It does not read, collect, sell or share your personal information, your browsing history, your searches or anything you type into Google Maps.

## What stays on your computer

- Your settings and saved presets, in Chrome's extension storage.
- Elevation tiles it has downloaded, and any areas you choose to save for offline use, in the extension's own cache.
- Pictures you save with "Save picture" go to your Downloads folder.

You can remove all of this by uninstalling the extension.

## What it downloads

To draw relief, Wonder Maps downloads public elevation tiles for the part of the map you are looking at from:

- Mapterhorn (tiles.mapterhorn.com)
- AWS Terrain Tiles (s3.amazonaws.com and elevation-tiles-prod hosts)

When hiking trails are shown (from zoom 13), it also downloads OpenStreetMap map data for the visible area from OpenFreeMap (tiles.openfreemap.org).

Like any web request, these servers can see your IP address and which map tiles were requested. Wonder Maps sends them nothing else. Their own policies apply to those requests.

## Permissions

- **storage, unlimitedStorage:** keep your settings, cached elevation tiles and saved offline areas.
- **activeTab:** capture the visible map when you press "Save picture".
- **Access to Google Maps pages:** to draw the relief and styles on the map.
- **Access to the elevation tile hosts above:** to download elevation data.
- **Access to tiles.openfreemap.org:** to download hiking trail data.

## Contact

Questions: open an issue at https://github.com/swsldr93/googlereliefmaps/issues

Google Maps is a trademark of Google LLC. Wonder Maps is not made, endorsed or sponsored by Google.

## Payments

The figurative maps and watermark-free pictures are a one-time purchase, handled by ExtensionPay (extensionpay.com) with Stripe. When you choose to buy or restore a purchase, a page from ExtensionPay opens where you enter your email address and payment details. Wonder Maps itself never sees your card details. The extension asks ExtensionPay whether this browser has paid and stores only that yes/no answer on your computer. ExtensionPay's own privacy policy covers the data it holds.

## Printed posters

If you order a printed poster, the poster picture is uploaded to the Wonder Maps print service (a Cloudflare Worker run by the developer) and kept for up to 60 days so it can be printed. You pay on a Stripe checkout page, where you enter your name, email, phone number, delivery address and card. Stripe passes your name, email, phone number and delivery address to the print service, which sends them with the picture to Gelato, who print and post it. Wonder Maps never sees your card details. Stripe's and Gelato's privacy policies cover the data they hold. Nothing is uploaded unless you click "Order a printed poster".
