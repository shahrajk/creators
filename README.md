# Creator applications site

A single page with an application form. Answers are saved to a private Google Sheet.

## 1. Connect the Google Sheet

1. Create a blank sheet at <https://sheets.new> and give it a name.
2. Open **Extensions > Apps Script**. Replace everything in the editor with the contents of `google-sheet/Code.gs`, then save.
3. Choose **setup** in the function menu at the top and select **Run**. Google asks you to allow the script to use your sheet. An "Applications" tab then appears in the sheet.
4. Select **Deploy > New deployment**, choose the type **Web app**, and set:
   - **Execute as:** Me
   - **Who has access:** Anyone
5. Select **Deploy** and copy the web app URL. It ends in `/exec`.
6. Paste the URL between the quotes in `config.js`.

"Anyone" lets people submit the form. It does not let them see the sheet, so keep the sheet's own sharing private.

If you edit the script later, use **Deploy > Manage deployments > Edit > New version** so the URL stays the same.

## 2. Publish on GitHub Pages

Push these files to a public repository, then open **Settings > Pages** and deploy from the `main` branch, root folder.

The social preview image address in `index.html` assumes the site is at `https://shahrajk.github.io/creators/`. Change `og:image` if the address is different.

When you change `styles.css`, raise the number in `styles.css?v=2` in `index.html` so returning visitors get the new version.

## Links to share

- Both roles: the site address
- Reel creator already chosen: add `?role=reel#apply`
- Brand face already chosen: add `?role=face#apply`
