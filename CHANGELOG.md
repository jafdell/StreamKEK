# Changelog

What's new in each version of StreamKEK, newest first.

<!-- The settings window shows this file under What's new, so keep its shape: a "## version - date"
     heading, then one "- " line per change, with ** around the part to show in bold. -->

## 1.13.1 - 2026-12-16

- **Filter chat by @name:** typing @ and a name in Twitch's chat box shows only the messages from chatters whose names start with it, so it's easy to see what someone said while you write to them. New messages from them show as they come, and removing the @ or sending the message shows all of chat again. A new setting under Chat, on by default.
- **Shorter hints:** the hints under each setting in this window are shorter, keeping what the setting does and what you need to use it.

## 1.13.0 - 2026-12-11

- **Catch up to live:** Twitch's player shows how far behind live a stream is, beside the volume, in purple once it's clearly behind. Click it to jump back to live.
- **Hide replies:** a new setting under Chat removes replies between other chatters from Twitch chat. Replies to you, and your own, still show. Off by default.
- **Hide extra badges:** a new setting under Chat hides every badge in Twitch chat except broadcaster, moderator, VIP, artist, subscriber, founder, Twitch staff and verified. Off by default.
- **Multi-stream lag:** if multi-stream lags on Windows with screens at different refresh rates, the README and the website's support page now explain how turning off Multiplane Overlay fixes it, while keeping 1440p.
- **Fixed:** a YouTube or Kick stream opened from a Twitch channel no longer closes when that Twitch channel raids, taking you to the raided channel.
- **Fixed:** with the sidebar collapsed, a live Twitch favorite showed twice, in Favorites and in its usual place.
- **Fixed:** in the Ambient theme, notices among chat's messages, like a subscription, stayed solid boxes on the lit chat. They're now a see-through dark tint that lets the stream's light show.
- **Fixed:** in the Ambient theme, a live channel's Home, About, Videos and Schedule tabs, opened for example by clicking the streamer's name under the player, showed the whole stream full-size behind the page.

## 1.12.3 - 2026-12-06

- **Sidebar previews:** hovering a live Twitch channel shows its title and preview together in one box beside the channel, like YouTube and Kick channels. A stream with guests lists each channel in it.
- **Open in a new tab:** a middle click or Ctrl+click on a YouTube or Kick channel in the sidebar, Favorites or the Following page opens its stream in a new Twitch tab, not on YouTube or Kick.
- **Fixed:** Kick streams could stay loading behind Kick's cookie prompt when nothing blocked the prompt, such as with Brave Shields off on Twitch. Your answer to it is now kept, and the stream starts.

## 1.12.2 - 2026-12-04

- **Bigger YouTube and Kick player:** the player is now as wide as the page and sized like Twitch's, so a tall window no longer leaves black bars above and below the video.
- **Faster:** Kick streams no longer wait four seconds before starting when a blocker, like Brave's, stops Kick's analytics.
- **Fixed:** on the Following page, the YouTube and Kick sections could make the whole page change width about three times a second, at some window sizes.
- **Fixed:** clicking a channel under Favorites now opens its stream, not its Home page, after you've been on a channel's Home page.

## 1.12.1 - 2026-12-03

- **Less motion:** when your computer is set to show less motion, the Seasons and Specials themes stay still and Ambient stays black. This window now says so under the theme picker, and where to change it.
- **Fixed:** Hide Hype Train now also hides Twitch's new banner that says a Hype Train is incoming.
- **Fixed:** in the Ambient theme, the channel's own color no longer flashes under the player and behind chat when a stream opens.

## 1.12.0 - 2026-12-02

- **Ambient theme:** a new black theme that lights the page around the player with the stream's colors, like lights behind a TV. The sidebar, chat and top bar take the colors of the nearest edge of the picture, on Twitch, YouTube and Kick streams. Pick it under Appearance, first under Specials. Theme animations turns the light off.
- **Kick chat in light themes:** Kick's chat is now light in a light theme, like Cotton Candy or Twitch's own Light, as YouTube's chat is. It stays dark in theatre mode, stacked mode and floating chat.
- **Fixed:** with Hide pinned messages or Hide drops on, an empty strip could cover the top of Twitch chat for a few seconds, cutting off the first message. It's gone now.

## 1.11.1 - 2026-12-01

- **Fixed:** with a light theme, like Cotton Candy, chat in theatre mode, stacked mode and floating chat was hard to read. It's now dark there in every theme, on Twitch, YouTube and Kick streams.

## 1.11.0 - 2026-11-28

- **Picture-in-picture (Alt+P):** a button in Twitch's player pops the stream out into a small window that stays on top of your other apps. YouTube and Kick streams, and every stream in multi-stream, have one too, at the middle of the player's right edge. Twitch keeps the stream's quality while the window is open.
- **Floating chat on either side:** a button in floating chat's bar lines the messages up against the left or the right edge.
- **Background behind each message:** another button in floating chat's bar puts the background behind each message only, so more of the stream shows. The slider sets how solid it is.
- **Finding StreamKEK:** after a first install, the first Twitch page you open points out StreamKEK's button in the top bar, once.
- **Fixed:** with Start the stream when a channel goes live on, the stream now also starts when Twitch shows the channel as live but its player stays empty.
- **Faster:** chat with highlighted words no longer gets slower the longer a tab stays open, and checking whether YouTube channels you added are live downloads much less.

## 1.10.0 - 2026-11-24

- **Volume boost:** a lightning bolt button beside the sound button in Twitch's player makes a quiet stream or video up to four times louder, without distorting the loud moments. It turns off when you reload or change channel.
- **About under YouTube and Kick streams:** scroll down under a stream to see a Kick channel's followers, description, links and panels, or a YouTube stream's description.
- **New after an update:** What's new gets a small New tag in this window's list after StreamKEK updates, until you open it.
- **Faster:** dragging a channel from the sidebar is smoother, Twitch's pages are lighter in a theme with motion, and checking who's live on YouTube downloads much less.

## 1.9.1 - 2026-11-23

- **New logo:** StreamKEK has a new icon in the browser toolbar, Twitch's top bar and the settings window.

## 1.9.0 - 2026-11-21

- **Fullscreen in multi-stream:** a new button in multi-stream's top bar fills the whole screen with every stream and chat. The bars hide there, so the streams get all the room, and come back when you move the mouse.
- **Fixed:** audio only no longer stops with error #4000 on some Twitch channels.

## 1.8.0 - 2026-11-19

- **Themes:** 16 themes recolor Twitch, the settings window, the stream view and YouTube's chat, like Midnight, Slate, Synthwave and one for each season. Pick one under Appearance. Dark and Light are Twitch's own two, and the setting takes over from Twitch's Dark Theme switch.
- **Theme animations:** the Seasons and Specials themes move a little, like snow falling in Winter, behind the sidebar and where a page is empty. It's on by default, under Appearance.
- **Fixed:** on the Following page, the YouTube live and Kick live cards no longer shrink to nothing when another extension hides Twitch's first card.

## 1.7.2 - 2026-11-18

- **Fixed:** in a tab you come back to, a favorite that went live could stay under Followed Channels for up to a minute when Twitch didn't answer the first time. It's now asked again within seconds.

## 1.7.1 - 2026-11-16

- **Fixed:** with Start the stream when a channel goes live on, a stream that Twitch started in the picture at the top of the channel's Home now opens in the normal view, with chat beside it.

## 1.7.0 - 2026-11-14

- **Latest emote in the chat box:** Twitch's empty chat box shows the name of the emote chat used last, and Tab puts it in your message. It's on by default, under Chat.
- **Recently used emotes:** the emote picker starts with the emotes you sent last, Twitch's own included.
- **When you followed a channel:** type /followed in Twitch chat to see the date you followed the channel, shown only to you. Your own card in chat shows it too. It's on by default, under Chat.
- **Sort order that sticks:** the sort you pick on Browse, live channels and category pages stays in new tabs and through a reload, instead of going back to Recommended For You.
- **Start the stream when a channel goes live:** wait on an offline Twitch channel and the stream starts by itself when it goes live, with no refresh. It's off by default, under Player.
- **License:** StreamKEK is now under MIT with the Commons Clause: free to use, change and share, but not to sell.

## 1.6.0 - 2026-11-13

- **Audio only (Alt+A):** a headphones button in Twitch's player plays a live stream or a Twitch video with sound and no picture, so the picture isn't downloaded.
- **Reload player on errors:** when Twitch's player stops with an error like #2000, it reloads by itself, also in a background tab. It's on by default, under Player.
- **Keep quality in background tabs:** stops Twitch from lowering a live stream to 360p about a minute after you switch to another tab. It's off by default, under Player.
- **See deleted messages:** keep reading a message in Twitch chat after a moderator deletes it, shown faded and crossed out. It's off by default, under Chat.

## 1.5.0 - 2026-11-11

- **Go-live notifications:** get a notification when a channel in your Favorites starts a stream on Twitch, YouTube or Kick, also with no Twitch tab open. It's off by default, under Notifications.
- **Resize streams in multi-stream:** drag between two streams to make one bigger and the other smaller, and double-click to put the sizes back.
- **Sound bars in multi-stream:** moving bars show which stream has the sound.
- **Settings window:** every category is on one page, and the list on the left scrolls to each one.
- **Fixed:** the Stream quality setting now applies to Twitch streams in multi-stream.

## 1.4.2 - 2026-11-10

- The README and the bug report and feature request forms now name Kick alongside Twitch and YouTube.

## 1.4.1 - 2026-11-08

- **Fixed:** the star on a favorite shows again, instead of an empty circle.

## 1.4.0 - 2026-11-07

- **Emotes in the chat box:** a 7TV, BTTV or FFZ emote you type turns into its image.
- **Emote picker:** a button in the chat box opens a searchable list of the channel's and the global emotes.
- **Autocomplete emotes with Tab:** type the start of an emote's name and press Tab. It's off by default.
- **Backup and restore:** save your settings, channels, favorites and chat words to a file, and put them back after a reinstall.

## 1.3.0 - 2026-11-07

- **7TV, BTTV and FFZ emotes:** they show in Twitch chat, including animated ones, with no other extension needed.
- **Emote names:** hover an emote to see what to type, and click it to add it to your message.
- **Chat font size:** it now also scales emotes and the badges next to names.

## 1.2.0 - 2026-11-06

- **Multi-stream:** drag a channel from the sidebar onto the page to watch two to four streams at once, from Twitch, YouTube and Kick together.
- **Favorites:** drag a channel to the top of the sidebar, or press its star, to keep channels from all three sites together in your own order.
- **Blocked and highlighted words:** remove chat messages containing the words you choose, or make them stand out, in Twitch, YouTube and Kick chat.
- **Hide For You:** a new setting removes the For You heading, the stories and the watch streak from the sidebar.
- **Kick volume:** the volume you pick carries over to the next stream and a browser restart.
- **Fixed:** YouTube Live and Kick Live no longer disappear from the collapsed sidebar after a reload.

## 1.1.0 - 2026-11-05

- **Kick Live:** the Kick channels you follow get their own section in the sidebar, with the same stream view and chat as YouTube streams.
- **Hide channels:** hide a YouTube or Kick channel you don't want to see, and show it again from the channel manager.
- **New settings:** hide what streamers' extensions show over the video, and turn off stream previews.
- **Sidebar highlight:** the Twitch channel you're watching stays highlighted.
- **Fixed:** long-running and 24/7 YouTube streams no longer go missing from your live subscriptions.
- **Fixed:** input boxes no longer take focus when the settings window opens.

## 1.0.1 - 2026-11-05

- **Stream previews:** hover a live channel in the sidebar to see an image of the stream.
- **Feedback:** the settings window links to report a bug, request a feature and open the GitHub page.

## 1.0.0 - 2026-11-05

- **YouTube live streams on Twitch:** watch them with chat in a Twitch-style view, from the sidebar or the Following page.
- **Floating chat, stacked mode and theatre mode:** for Twitch and YouTube streams, with Alt+C, Alt+S and Alt+T.
- **Stream quality and chat font size:** choose what streams start at, and how big chat's text is.
- **Cleaner chat and sidebar:** hide the parts of Twitch's chat and sidebar you don't use.
- **Auto-claim channel points:** off by default.
