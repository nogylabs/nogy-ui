export const MISSION_STEPS = [
  {
    key: 'COMPLETE_ACTIVITY',
    title: 'Complete an Activity',
    description: 'Complete any activity in the workspace where you are the reporter.',
    caption: 'Navigate to Activities and move an item to Done.',
    imageUrl: '/challenge/templates/default/step-1.gif',
    tips: ['Open Activities from the sidebar', 'Select or create an activity', 'Move it to Done and watch your score increase'],
    durationSeconds: 45,
  },
  {
    key: 'CREATE_WIKIPAGE',
    title: 'Create a Wiki Page',
    description: 'Create any new wiki page in the challenge workspace.',
    caption: 'Open Wiki and create a new page with content.',
    imageUrl: '/challenge/templates/default/step-2.gif',
    tips: ['Navigate to Wiki', 'Create a new page', 'Add a heading and some content'],
    durationSeconds: 60,
  },
  {
    key: 'EXPLORE_WORKSPACE',
    title: 'Explore NoGira',
    description: 'Visit workspace surfaces and earn first-touch exploration points.',
    caption: 'Use the sidebar to explore Activities, Plan, Wiki, and Insights.',
    imageUrl: '/challenge/templates/default/step-3.gif',
    tips: ['Use the sidebar to navigate', 'Visit Activities, Plan, Wiki, Insights', 'Comment or attach files for bonus points'],
    durationSeconds: 90,
  },
] as const;
