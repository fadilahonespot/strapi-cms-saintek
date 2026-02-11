/**
 * Plugin SIAKAD - Server Entry Point
 * Sistem Informasi Akademik untuk CMS Kampus
 */

import register from './server/register';
import bootstrap from './server/bootstrap';
import destroy from './server/destroy';
import config from './server/config';
import contentTypes from './server/content-types';
import controllers from './server/controllers';
import routes from './server/routes';
import services from './server/services';

export default {
  register,
  bootstrap,
  destroy,
  config,
  contentTypes,
  controllers,
  routes,
  services,
};
