# Send to Ghost

A plugin for [Obsidian](https://obsidian.md) that allows you to send, publish, and update your notes to sites running [Ghost](https://ghost.org).

## Usage
### Compatibility with Ghost Pro
The Starter tier of Ghost's managed [Ghost Pro](https://ghost.org/pricing/) service prohibits the use of custom integrations. You can still connect using your Staff Access Token (see below), but some users have reported that Ghost silently rejects posts from the plugin and returns inaccurate data, so I recommend upgrading to the Publisher tier before using it[^1].
### Setup
#### 1. Get your staff access token
Send To Ghost uses **Staff Access Tokens** to work. Every [Staff User](https://docs.ghost.org/staff) has their own Staff Access Token with all the same permissions that they have. To get your Staff Access Token:
1. Go to your dashboard at `example.com/ghost` (where `example.com` is your Ghost site), or `example.ghost.io` if you're using Ghost Pro (where `example` is your site name).
2. Click your profile picture in the bottom-left corner and click "Your Profile"
3. Scroll down to the bottom of the popup to find your token. Hover over it and click "Copy" to copy it.

**Note:** Send to Ghost will also work with [Admin API Tokens](https://ghost.org/integrations/custom-integrations/), which grant all permissions to integrations use them. I recommend using Staff Access Tokens because of their more limited permissions.

#### 2. Add the token as a secret
Send to Ghost uses Obsidian's Secrets system to access your Staff Access Token securely. To add your token to Obsidian:
1. Open Obsidian's settings and select "Send to Ghost" under "Community Plugins"
2. Click the "Link..." button next to the "Access token" setting
3. In the "Select secret" dialogue that appears, click "Add secret"
4. In the "Add secret" dialogue, add an ID (anything you want), paste your Staff Access token in the "Secret" field, and click "Save".
4. Back in the "Select secret" dialogue, select the secret you just created, and click "Save"

> [!IMPORTANT]
> Obsidian does not sync secrets between devices, so you need to add your token as a secret on each device you want to use

#### 3. Add your site address
Above the "Access token" setting is the “Site address” setting, which you should set to the your site's base URL, or your `ghost.io` URL if you're using Ghost Pro.

### Usage
You can either send posts to Ghost as they are, or through a publishing dialogue that lets you customise how your note is published or scheduled (see: [Commands](#commands)). By default, any images in your post are automatically uploaded to Ghost, and cached to avoid duplicate uploads. Some [Properties](#note-properties) will be added to the note, which allows you to update the note's associated post by sending it to Ghost again. You can change these behaviours in [Settings](#settings).

### Commands
Commands can be accessed through Obsidian's [command palette](https://obsidian.md/help/plugins/command-palette).

- ***Send the current note to Ghost***: The currently open note is sent directly to Ghost, as a draft by default, and configured using its [note properties](#note-properties). This command is useful if you want to send your note as a draft and publish it inside Ghost.
- ***Publish or schedule note***: A dialogue is presented to configure your note for publishing, and the note is published or scheduled with the options you choose. This command is best if you want to publish your notes directly from Obsidian.
- ***Reset note "last-updated" property***: If you have the **Overwrite Protection** setting enabled, Send to Ghost will refuse to send notes which have been modified in Ghost since you last sent them. This command sets the `last-updated` note property to the current time, letting you send the note anyway. It will **overwrite** whatever is in Ghost with its current content and properties.
- ***Clear image link cache***: Resets Send to Ghost's record of which images it has already sent to Ghost. This means that *all* images in future notes will be re-uploaded to Ghost, regardless of whether they have been uploaded before. You should usually only use this command if you move to a new site that doesn't have your old images.

#### Ribbon Icon
The easiest way to send your note to Ghost is by clicking the ghost icon in the ribbon on the left of the Obsidian window. This will either run the ***Publish or schedule note*** command (the default) or the ***Send the current note to Ghost*** command, depending on the **Ribbon Action** setting.

### Settings
- **Site address**: The web address of your Ghost site's admin dashboard. Usually, this is the same as the URL of your regular site, but if you're using Ghost Pro, it will be `example.ghost.io`, where `example` is the name of your site.
- **Access token**: Your Staff Access Token which allows the plugin to connect to Ghost (see [Setup](#setup))
- **Ribbon action**: What the ghost icon in the ribbon on the left of the Obsidian window should do:
	- **Open publish/schedule dialogue** (default): Runs the ***Publish or schedule note*** command
	- **Send directly**: Runs the ***Send the current note to Ghost*** command
- **Default post status**: The status assigned to your posts if you send your note directly without setting the `post-status` property:
	- **Draft** (default): The post will only be visible to you and other staff users on your Ghost site until you publish it
	- **Published**: The post will be published on your site and visible to those who have access to new posts in [Ghost membership settings](https://ghost.org/help/setup-members/#choose-membership-settings)
	- **Scheduled**: The post will be sent as a draft and published at the time you specify with the `publish-at` property
- **Post upload format**: How your notes are sent to Ghost:
	- **HTML** (default): The note is sent as HTML, and Ghost converts it to its native editor format
	- **Markdown card**: The note is sent as Markdown inside a Ghost Markdown card. This means the text in Ghost will be exactly what you wrote, although Ghost may render it slightly differently than Obsidian.
	- **HTML card**: The Ghost is sent as HTML inside an HTML card, which Ghost doesn't convert. This means any custom HTML you write will be preserved.
- **Strip comments from Markdown** (default: `true`): Remove `<!--HTML-->` and `%%Obsidian%%` comments from your note before sending it to Ghost if **Post upload format** is set to **Markdown**. **HTML** and **HTML Card** formats always have comments stripped by Obsidian's Markdown parser.
- **Infer post title from...**: How to set the post's title if you don't set the `post-title` property:
	- **Note name** (default): The title will be set to the name of the note being sent
	- **Top heading**: The title will be set to a Heading 1 (`# Heading`) at the top of the note, if one is present.
	- **None**: The note will fail to send if the `post-title` is not set.
- **Infer featured image from top image** (default: `true`): If the `featured-image` property is not set, the plugin will look for an image at the top of the note or below a Heading 1 (`# Heading`) to set as the featured image
- **Upload local images** (default: `true`): Upload images in the note which are stored inside your vault to Ghost so that they show in the Ghost post. The URLs of images that are uploaded are cached so that the same image isn't uploaded twice.
- **Strip Wikilink formatting** (default: `true`): Remove the square brackets from `[[wikilinks]]` in your note before sending it to Ghost. Markdown links are not stripped.
- **Update note with post properties** (default: `true`): Adds certain [properties](https://help.obsidian.md/properties) (see: [Note Properties](#note-properties)) to your note after it has been sent to Ghost, allowing you to edit the post or change its status by sending it to Ghost again
- **Overwrite protection**: Prevents sending your note to Ghost if the note's associated Ghost post has been updated since the note was last sent, protecting you from overwriting more recent changes. To override it, use the ***Reset note "last-updated" property*** command
- **Default email newsletter**: The slug of the newsletter to send published posts to if the `newsletter` property is not set.
- **Email only by default**: Send posts by email only, without publishing them on your site, to the newsletter in **Default email newsletter** or the `newsletter` property.

### Note Properties
Send to Ghost uses [note properties](https://help.obsidian.md/properties) (sometimes known as front matter) to customise how your note is sent to Ghost, and to store information about the note's associated Ghost post, allowing you to edit the post by sending the note to Ghost again.


- `post-id`: The ID of the note's associated Ghost post. This allows you to send a note to Ghost again to edit its associated post.
- `post-title`: The title of the post. Depending on your settings, this is implicitly set using either the note name or the first heading, but the `post-title` property always overrides them.
- `post-slug`: Manually set the page URL, known as the slug. If this is not set, Ghost will generate a slug automatically based on the post's title.
- `authors`: The email addresses of the post authors. By default, your Ghost user is credited with all posts you send to Ghost.
- `post-status`: The status of your created post: `draft`, `published`, `scheduled`, or `sent`. The default status is controlled by the **Default post status** setting.
- `post-tags`: A list of [Ghost tags](https://ghost.org/help/tags/) to tag your post with.
- `newsletter`: The newsletter to send the post to if the post status is published. The default newsletter is controlled by the **Default email newsletter** setting.
- `email-only`: If the the post's status is `published` and a newsletter is set, setting this property to `true` will email the post without publishing it on your Ghost site.
- `email-segment`: An NQL query to filter which members the post is emailed to, commonly `status:free` (free members only) or `status:-free` (paid members only). For more information, see [Ghost's documentation](https://docs.ghost.org/admin-api/posts/sending-a-post).
- `publish-at`: The date and time at which your post will show as having been published, or will be published if its status is set to `scheduled`
- `last-updated`: The time that the note's associated post was last updated. If the **Overwrite protection** setting is enabled, this will be checked against the note's associated Ghost post, to prevent you overwriting more recent changes.


## Help and Bug Reports
If you need help or find a bug, please submit an [issue](https://github.com/jlindop/obsidian-send-to-ghost/issues/new).

## Development
These instructions may be useful if you want to build or hack with the code yourself, however, external contributions will generally not be accepted.

### Building
Send to Ghost uses [PNPM](https://pnpm.io) for dependency management. Once you have downloaded the source code (and installed PNPM, if necessary), run `pnpm i` to install its dependencies.

Once the dependencies are installed, you can run `pnpm build` or `pnpm dev` to build it for production or development, respectively. Building for production outputs the extension code and manifest file to `build/send-to-ghost`, while building for development will output the code into the included `test-obsidian-vault` vault.

To manually install the plugin into your Obsidian vault, copy the `build/send-to-ghost` folder into the `.obsidian/plugins` folder inside your vault. Because it starts with a `.`, `.obsidian` is hidden by default on most operating systems, so you may have to reveal hidden files to see it.

### Testing
To assist with testing, the repository includes an Obsidian vault and Docker Compose file to run a local Ghost site, both configured for testing.

#### Test Obsidian vault
The `test-obsidian-vault` folder contains an Obsidian vault which you can use for testing during development. If you build the plugin using `pnpm dev`, the built plugin will be copied into it. The vault has the [Hot Reload](https://github.com/pjeby/hot-reload) plugin installed to automatically reload Send to Ghost whenever you build it, but all other preferences have been left as default.

#### Test Ghost site
The `test-ghost-site` folder contains a [Docker Compose](https://docs.docker.com/compose/) file which will provision a local Ghost site and MariaDB database for testing, accessible at [http://localhost:3003](http://localhost:3003).

To run it, you must have [Docker](https://docs.docker.com/get-started/introduction/) installed, then:
1. Navigate to the `test-ghost-site` folder
```shell
cd test-ghost-site
```
2. Start the test site
```shell
docker compose up -d
```

Docker will fetch and create the Ghost site and MariaDB database, storing their data in `test-ghost-site/Data`. If you ever need to wipe the site, just delete that folder. The site will be served on [http://localhost:3003](http://localhost:3003); if it doesn't appear, try running `docker compose logs` to troubleshoot the problem. The first time you run it, you will need to go through its onboarding flow to create a staff user for yourself and get a Staff Access Token for Send to Ghost (see [Settings](#settings)).

## Credits
This plugin was inspired by Jay Nguyen's [obsidian-ghost-publish](https://github.com/jaynguyens/obsidian-ghost-publish) plugin. It includes code from the following libraries:
- TypeScript and TSLib, licensed under the [Apache 2.0 license](https://github.com/microsoft/TypeScript?tab=Apache-2.0-1-ov-file#Apache-2.0-1-ov-file)
- [The Obsidian API](https://github.com/obsidianmd/obsidian-api), Copyright 2022 Dynalist Inc., licensed under the [MIT license](https://github.com/obsidianmd/obsidian-api?tab=MIT-1-ov-file)
- [Jose](https://github.com/panva/jose), Copyright 2018 Filip Skokan, licensed under the [MIT license](https://github.com/panva/jose?tab=MIT-1-ov-file)

[^1]: But if you try using the plugin with a Starter plan and it works, I'd be interested to hear about it.
