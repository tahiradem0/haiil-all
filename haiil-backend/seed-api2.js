async function seed() {
  try {
    // We can't fetch GymAdmins easily if there's no API for it without auth
    // Let's just create a trainer and see if it gives a specific error
    // Oh wait, I can use a prisma script with `node` by importing the transpiled code or just fetch the user's mobile-profile first!
    
    // Fetch profile of the user to get a valid gymId
    const profileRes = await fetch('http://localhost:4000/members/mobile-profile/tahiradem.1997@gmail.com');
    const profile = await profileRes.json();
    console.log('Profile gymId:', profile.gym?.id);
    
    if (!profile.gym?.id) {
      console.log('User has no gym!');
      return;
    }

    const gymId = profile.gym.id;

    console.log('Creating trainer for gym:', gymId);
    const trainerRes = await fetch('http://localhost:4000/group-programs/trainers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gymId,
        name: 'Jane Doe',
        phone: '+251911223344',
        bio: 'Expert trainer',
        specializations: ['Yoga', 'HIIT']
      })
    });
    
    let trainer = await trainerRes.json();
    console.log('Trainer:', trainer);

    if (trainer.statusCode === 500) {
      console.log('Maybe trainer already exists. Fetching trainers...');
      const trainersRes = await fetch(`http://localhost:4000/group-programs/gym/${gymId}/trainers`);
      const trainers = await trainersRes.json();
      trainer = trainers[0];
    }

    if (!trainer || !trainer.id) {
      console.error('Failed to get trainer');
      return;
    }

    console.log('Creating program...');
    const programRes = await fetch('http://localhost:4000/group-programs/programs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gymId,
        trainerId: trainer.id,
        name: 'Morning HIIT',
        description: 'High intensity interval training.',
        type: 'group_class',
        difficulty: 'intermediate',
        maxParticipants: 20,
        schedule: { days: ['Mon', 'Wed', 'Fri'], startTime: '08:00 AM', endTime: '09:00 AM' },
        status: 'active'
      })
    });

    const program = await programRes.json();
    console.log('Program:', program);

    console.log('Fetching all programs for gym:', gymId);
    const all = await fetch(`http://localhost:4000/group-programs/gym/${gymId}/programs`);
    console.log(await all.json());

  } catch (err) {
    console.error(err);
  }
}

seed();
