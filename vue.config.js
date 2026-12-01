const path = require('path'); // eslint-disable-line @typescript-eslint/no-var-requires
const config = require('@rancher/shell/vue.config'); // eslint-disable-line @typescript-eslint/no-var-requires

// Hack week: the A2UI adapter and Rancher catalog are read straight from the dashboard worktree.
const A2UI_DEMO_DIR = process.env.A2UI_DEMO_DIR || path.join(process.env.HOME, 'cc-worktree/rancher-dashboard/a2ui-hack-week/pkg/a2ui-demo');

const shellConfig = config(__dirname, {
  excludes: [],
  // excludes: ['fleet', 'example']
});

// The shell hardcodes 8005 for the dev server and its hot-reload socket; PORT lets this run beside the dashboard.
if (process.env.PORT && shellConfig.devServer) {
  shellConfig.devServer.port = Number(process.env.PORT);
  shellConfig.devServer.client.webSocketURL.port = Number(process.env.PORT);
}

const shellConfigureWebpack = shellConfig.configureWebpack;

shellConfig.configureWebpack = (webpackConfig) => {
  shellConfigureWebpack(webpackConfig);

  webpackConfig.resolve.alias['@a2ui-demo'] = A2UI_DEMO_DIR;
  // Search our node_modules first, or files under A2UI_DEMO_DIR load a second copy of vue, web_core and zod
  // from the dashboard's node_modules. An alias to the web_core directory would bypass its exports map.
  webpackConfig.resolve.modules.unshift(path.join(__dirname, 'node_modules'));

  // The shell's ts-loader sets rootDir to this folder, which rejects the TypeScript under A2UI_DEMO_DIR (TS6059).
  const rootDir = path.parse(__dirname).root;

  webpackConfig.module.rules.forEach((rule) => {
    (Array.isArray(rule.use) ? rule.use : []).forEach((use) => {
      if (use.loader === 'ts-loader' && use.options?.compilerOptions) {
        use.options.compilerOptions.rootDir = rootDir;
      }
    });
  });
};

module.exports = shellConfig;
