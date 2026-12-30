# Volute Dashboard Skin

The update links require public read access to the release files. While this repository is private, automatic distribution is inactive.

Once public, [install in Tampermonkey](https://raw.githubusercontent.com/OI1ver/volute-dashboard-skin/main/volute-dashboard.user.js). Existing local installs need this one-time update. Leave automatic updates enabled.

## Release
Edit work/skin.js or work/skin.css and increase @version in work/build.py. Run python3 work/build.py then node --check volute-dashboard.user.js. Commit the source and both generated files together and push to main. Tampermonkey checks on its own schedule.
