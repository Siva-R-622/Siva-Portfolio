// { 'Programming': ['Python', ...], ... } in the order shown on the site
export const groupSkills = (rows) => rows.reduce((groups, { category, name }) => {
    (groups[category] ||= []).push(name);
    return groups;
}, {});
