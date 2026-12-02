import { initAvatar } from './avatar.js';
import { initFooter } from './footer.js';
import { initProjects } from './pinned-projects.js';
import { initSectionNavigation } from './section-navigation.js';

const navigation = initSectionNavigation();
initFooter();
initProjects();
initAvatar(navigation);
