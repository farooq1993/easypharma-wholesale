from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ('wholesaleApp', '0043_tenant_city_tenant_state_code'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='BusinessGroup',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=200)),
                ('code', models.SlugField(max_length=80, unique=True)),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('owner', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='business_groups', to=settings.AUTH_USER_MODEL)),
            ],
            options={'verbose_name': 'Business Group', 'verbose_name_plural': 'Business Groups', 'ordering': ['name']},
        ),
        migrations.AddField(
            model_name='tenant', name='business_group',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='firms', to='wholesaleApp.businessgroup'),
        ),
        migrations.AddField(
            model_name='tenant', name='entity_type',
            field=models.CharField(choices=[('Agency', 'Agency'), ('Store', 'Medical Store')], default='Agency', max_length=12),
        ),
        migrations.AddField(
            model_name='tenant', name='parent_tenant',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='child_stores', to='wholesaleApp.tenant'),
        ),
        migrations.CreateModel(
            name='Godown',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=120)),
                ('code', models.CharField(blank=True, max_length=40)),
                ('is_default', models.BooleanField(default=False)),
                ('is_expiry_damage', models.BooleanField(default=False)),
                ('is_active', models.BooleanField(default=True)),
                ('tenant', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name='godown_records', to='wholesaleApp.tenant')),
            ],
            options={'ordering': ['name']},
        ),
        migrations.AddConstraint(
            model_name='godown',
            constraint=models.UniqueConstraint(condition=~models.Q(code=''), fields=('tenant', 'code'), name='uniq_godown_code_per_tenant'),
        ),
        migrations.CreateModel(
            name='UserTenantAccess',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('can_view_cost', models.BooleanField(default=False)),
                ('can_view_margin', models.BooleanField(default=False)),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('tenant', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='user_accesses', to='wholesaleApp.tenant')),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='tenant_accesses', to=settings.AUTH_USER_MODEL)),
            ],
        ),
        migrations.AddConstraint(
            model_name='usertenantaccess',
            constraint=models.UniqueConstraint(fields=('user', 'tenant'), name='uniq_user_tenant_access'),
        ),
        migrations.CreateModel(
            name='TenantFeatureSetting',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('codename', models.SlugField(max_length=100)),
                ('label', models.CharField(max_length=150)),
                ('is_enabled', models.BooleanField(default=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('tenant', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='feature_settings', to='wholesaleApp.tenant')),
            ],
            options={'ordering': ['label']},
        ),
        migrations.AddConstraint(
            model_name='tenantfeaturesetting',
            constraint=models.UniqueConstraint(fields=('tenant', 'codename'), name='uniq_tenant_feature_setting'),
        ),
    ]
