# Project UI design standard

- Design mobile-first against a portrait reference viewport of **390 × 844 CSS pixels**.
- Keep the app's primary screens and screen-sized cards portrait; do not use square aspect ratios for them. Content elements such as icons and character portraits may be square when appropriate.
- On desktop, keep app content in a centered mobile-width column (maximum 430 CSS pixels) instead of stretching screens to fill a landscape window.
- Use flexible sizing and vertical scrolling when content exceeds the viewport. Never clip essential controls to preserve a fixed screen size.
- Check responsive layouts at the reference viewport and at a narrow 320 CSS pixel width before considering UI work complete.
- On the gender-selection screen, preserve the 3:4 portrait stage and show its illustration at full width without horizontal cropping. Keep the male and female selection cards over the lower art at `top: 43%`, `bottom: 8%`, `width: 41%`, with 7% side offsets; keep the individual portrait icons within the cards. The gender screen only picks the gender: choosing a card does not resize it, and nothing else appears there.
- After the gender screen comes the appearance screen: the chosen character alone, in a portrait card twice the width of a gender card (82% of the stage), with the heritage choice and then the skin, hair, eyebrow and eye colour rows appearing one by one below it. Eyebrows follow the hair until a colour is picked for them. Next is the face editor: the same portrait, smaller and closer to the face, stays in view with the part tabs under it while the sliders scroll, and a swipe turns the head. The body screen with the full-height figure comes after that.
