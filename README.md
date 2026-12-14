![opnsense-catppuccin logo](./assets/logo.png)

# opnsense-catppuccin

### Install

1. Download the tarball for your theme from the [releases page](https://github.com/givensuman/opnsense-catppuccin/releases)
2. Enable SSH in System > Settings > Administration and log in with root permissions
3. Copy the tarball for the theme you want to the firewall

   ```bash
   scp opnsense-theme-catppuccin-<flavor>-<accent>.tar.gz <user>@<ip>:/home/<user>
   ```

4. Extract it into the themes folder

   ```bash
   tar -xzf opnsense-theme-catppuccin-<flavor>-<accent>.tar.gz -C /usr/local/opnsense/www/themes/
   chown -R root:wheel /usr/local/opnsense/www/themes/catppuccin-<flavor>-<accent>
   ```

5. Select the theme in System > Settings > General > Theme and save
6. Refresh your browser

![opnsense-catppuccin screenshot](./assets/screenshot.png)

### Uninstall

Select another theme in System > Settings > General, then delete only the folder of the theme you installed:

```bash
rm -rf /usr/local/opnsense/www/themes/catppuccin-<flavor>-<accent>
```

### Acknowledgment

This is a fork of [ariamis/opnsense-themes](https://github.com/ariamis/opnsense-themes) modified to generate themes for the [Catppuccin](https://github.com/catppuccin) palette.
