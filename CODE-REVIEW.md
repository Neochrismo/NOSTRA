# Review and targeted fixes — 16 November 2026

This pass preserves the current catalogue, listings, approval, delivery, checkout, verification and account-role design. It does not change the database contract or apply a migration.

## Fixed

- HTTP browser sessions could fail at `crypto.randomUUID()` when sending messages, starting checkout/payment or submitting problem reports. These paths now reuse the existing cryptographically random UUID fallback. Message and problem-report identifier creation is inside the error handler so unsupported browser features cannot leave the submit button stuck.
- Several API clients had no deadline, or lost their deadline when a page supplied its own cancellation signal. Request cancellation now combines a bounded network timeout with page cancellation. Camera and evidence upload timeouts remain separate from ordinary requests.
- Login and cart initialization could throw if device storage was blocked. Cookie sessions and the server cart now continue without storage access.
- Malformed wishlist storage could reach product cards as an object instead of an array; writes could throw on blocked or full storage. Invalid entries are discarded safely and controls continue working in memory. Valid existing string and numeric product IDs are retained.
- The camera-storage test still expected the old Nostra name. It now checks the current ABARO message.
- Existing context hook exports had two Fast Refresh lint failures. Narrow exceptions preserve the current context imports, consistent with the authentication and cart contexts.

## Buyer–seller chat requested during review

The inbox shows one entry for each buyer–seller pair. The existing product/order conversation records are retained as context, while message reads and read acknowledgements span that pair. Existing conversation URLs still work. Messages carry their product or order label; new messages use the context of the product/order that opened the chat.

The compact composer sits beneath one scrolling message log. Older history loads at the top using message cursors, rather than Next/Previous message pages. Incoming updates merge by message ID and preserve loaded history. Scrolling through older messages does not jump to the bottom on each refresh. Sending a message scrolls to the newest message. Failed sends retain the text and retry identifier. Polling pauses while the page is hidden and resumes when visible. Inbox pagination remains separate from message history.

## Verification

- Frontend: all 60 Node tests pass, including upload recovery, draft isolation, readiness, delivery arithmetic, navigation, SEO/sharing, chat merging, blocked storage and request cancellation/deadlines.
- Backend: six checks pass for authentication boundaries, untrusted origins, production payment-simulator restrictions, LAN origin policy and media range parsing.
- Database-backed chat regression passes with temporary synthetic buyer, seller, outsider, products and messages. It verifies combined product history, one inbox entry, before/after cursors, outsider rejection and cross-product read acknowledgement. Cleanup is scoped to the fixture IDs.
- Frontend lint and compilation checked. Browser preview checks at phone width verify older-history loading, compact input, product labels, sending and input reset. The preview is synthetic and sends nothing to a real account.

## Limits and follow-up

This was a targeted code and regression review, not a claim that every runtime path is bug-free. A subsequent purchase-journey pass ran the database-backed order, verification and logistics suites and added a same-order registration-to-receipt regression; see `NOSTRA-SERVER/PURCHASE-JOURNEY-TEST.md`. Production load testing, real-device network-loss testing and a deployed social-preview check remain separate checks. The payment integration remains the existing test flow.

Restart the API after this update and refresh the frontend. No migration is required. To inspect combined chats, open Messages or use Message seller on a product. Opening a different product from the same seller uses its product context within the same buyer–seller history.
